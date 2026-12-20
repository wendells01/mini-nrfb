/* PC test of the Hacked Edition's transmit rules (tests/txguard_host.py builds it): the amateur regions of the TX lock
 * (0.6: BR by default, R1, R2, R3, chosen in the menu) with no UNLOCKED and no local service, every way the radio starts a transmission (voice PTT, a channel's split or
 * repeater offset, CW), and the app interface's guards on the BK4819 (radio/txguard.c).
 *
 * It reuses tests/radio_host.c's stand-in drivers (its main is renamed and not run). Built with REGION=0 (chosen in the
 * menu) and ENABLE_TX_UNLOCK=0, as features.mk has them. */
#define main radio_host_main
#include "radio_host.c"
#undef main

#include "radio/txguard.h"
#include "radio/brband.h"
#include "radio/morse.h"

#if TXLOCK_REGION != 0 || TXLOCK_UNLOCK != 0 || TXLOCK_LOCAL != 0
#error "build this test as the Hacked Edition: TXLOCK_REGION=0, TXLOCK_UNLOCK=0, no local service"
#endif

/* 0.6: each amateur region's bands, edges included (MHz x 100000) */
typedef struct { Region_t r; const char *name; uint32_t lo1, hi1, lo2, hi2; } RegBands_t;
static const RegBands_t REGS[] = {
	{ REGION_BR, "BR", 14400000u, 14800000u, 43000000u, 44000000u },
	{ REGION_EU, "R1", 14400000u, 14600000u, 43000000u, 44000000u },
	{ REGION_US, "R2", 14400000u, 14800000u, 42000000u, 45000000u },
	{ REGION_AU, "R3", 14400000u, 14800000u, 43000000u, 44000000u },
};
static bool reg_in(const RegBands_t *g, uint32_t f)
{
	return (f >= g->lo1 && f <= g->hi1) || (f >= g->lo2 && f <= g->hi2);
}

static int passed;
#define OK(c, ...) do { if (c) passed++; else { fails++; printf("FAIL: " __VA_ARGS__); printf("\n"); } } while (0)

static const uint32_t ALLOWED[] = {
	14400000u, 14500000u, 14552000u, 14800000u,            /* 2 m: 144-148 MHz, both edges */
	43000000u, 43500000u, 43900000u, 44000000u,            /* 70 cm: 430-440 MHz, both edges */
};
static const uint32_t REFUSED[] = {
	14801250u,              /* 148.0125, just above 2 m */
	15000000u,              /* 150.000 */
	15680000u,              /* 156.800, marine 16 */
	16255000u,              /* 162.550, NOAA weather */
	40600000u,              /* 406.000, distress beacons */
	44600625u,              /* 446.00625, PMR446 1 */
	46256250u,              /* 462.5625, GMRS/FRS 1 */
	9800000u,               /* 98.000, FM broadcast */
	14399000u,              /* 143.990, just below 2 m */
	42999000u, 44001250u,   /* just outside 70 cm */
	12150000u,              /* 121.500, airband */
};
#define N(a) (sizeof (a) / sizeof (a)[0])

/* PTT at f: true if the radio keyed; checks the chip was tuned to f and the PA left off when refused */
static bool ptt(uint32_t rx, uint32_t tx)
{
	gVfo.freq = rx;
	gVfo.tx_freq = tx;
	RADIO_Apply();
	bool on = RADIO_StartTx();
	return on;
}

int main(void)
{
	RADIO_Init();
	make_cal();
	CALIB_Set(cal);
	gVfo.power = POWER_LOW;
	gVfo.mod = MOD_AUTO;

#if NRFB_RATED_TX
	/* Real PTT and split paths with the NRFB driver and synthetic calibration. */
	const uint32_t yes[] = {13600000u, 17019000u, 17400000u, 40000000u, 48000000u};
	const uint32_t no[] = {13599999u, 17400001u, 22000000u, 35000000u, 39999999u, 48000001u, 52000000u};
	for (unsigned r = REGION_US; r < REGION_COUNT; r++) {
		TXLOCK_Set(TXL_HAM, (Region_t)r);
		for (unsigned i = 0; i < N(yes); i++) {
			bool on = ptt(yes[i], 0);
			OK(on && tuned_freq == yes[i] && reg30 == 0xC1FE && reg36 != 0x7F, "PTT %u", yes[i]);
			if (on)
				RADIO_EndTx();
		}
		for (unsigned i = 0; i < N(no); i++) {
			bool on = ptt(17019000u, no[i]);
			OK(!on && reg36 == 0x7F && RADIO_CwTxRefusalAt(no[i]), "split blocked %u", no[i]);
			if (on)
				RADIO_EndTx();
		}
	}
	gVfo.power = POWER_HIGH;
	OK(ptt(17019000u, 0) && tuned_freq == 17019000u && (reg36 >> 8) == cal[0x1D], "170.190 high bias");
	RADIO_EndTx();
	gVfo.power = POWER_LOW;
	OK(ptt(14500000u, 17019000u) && tuned_freq == 17019000u && (reg36 >> 8) == cal[0x9D], "split 170.190, VHF bias");
	TXGUARD_SetFrequency(45000000u);
	OK(tuned_freq == 17019000u, "no live PA band change");
	RADIO_EndTx();
	gVfo.rx_only = true;
	OK(!ptt(17019000u, 0), "RX only");
	gVfo.rx_only = false;
	for (unsigned i = 0; i <= 1; i++) {
		cal[0x9D] = i ? 0xFF : 0;
		CALIB_Set(cal);
		OK(!ptt(17019000u, 0) && reg36 == 0x7F, "invalid VHF calibration");
	}
	make_cal();
	CALIB_Set(cal);
	TXLOCK_Set(TXL_LOCKED, REGION_BR);
	OK(!ptt(17019000u, 0), "locked");
	TXLOCK_Set((TxLock_t)99, REGION_BR);
	OK(!ptt(17019000u, 0), "invalid mode");
	printf("NRFB V0.05: %d checks passed, %d failed\n", passed, fails);
	return fails != 0;
#endif

	/* 1. the lock itself: BR by default, chosen in the menu (0.6), HAM only */
	OK(TXLOCK_Region() == REGION_BR && TXLOCK_Mode() == TXL_HAM && !TXLOCK_RegionFixed(), "BR by default, HAM, chosen");
	TXLOCK_Set(TXL_HAM, REGION_BR);
	OK(TXLOCK_Region() == REGION_BR && TXLOCK_Mode() == TXL_HAM, "BR region, HAM mode");
	for (int r = 0; r <= REGION_COUNT; r++) {
		OK(!TXLOCK_Available(TXL_UNLOCKED, (Region_t)r), "no UNLOCKED in the image (region %d)", r);
		OK(!TXLOCK_Available(TXL_LOCAL, (Region_t)r) && !TXLOCK_Available(TXL_HAM_LOCAL, (Region_t)r),
		   "no local service in region %d", r);
	}
	{
		static const struct { TxLock_t m; Region_t r, got; } ASK[] = {
			{ TXL_UNLOCKED, REGION_BR, REGION_BR }, { TXL_UNLOCKED, REGION_US, REGION_US },
			{ TXL_LOCAL, REGION_US, REGION_US }, { TXL_HAM_LOCAL, REGION_EU, REGION_EU },
			{ TXL_LOCAL, REGION_AU, REGION_AU }, { TXL_HAM, REGION_ITU, REGION_BR },
			{ TXL_HAM, REGION_COUNT, REGION_BR }, { TXL_HAM, (Region_t)200, REGION_BR },
		};
		for (unsigned i = 0; i < N(ASK); i++) {
			TXLOCK_Set(ASK[i].m, ASK[i].r);
			OK(TXLOCK_Region() == ASK[i].got && TXLOCK_Mode() == TXL_HAM, "asked %s %s: got %s %s",
			   TXLOCK_ModeName(ASK[i].m, ASK[i].r), TXLOCK_RegionName(ASK[i].r),
			   TXLOCK_ModeName(TXLOCK_Mode(), TXLOCK_Region()), TXLOCK_RegionName(TXLOCK_Region()));
		}
	}
	/* the menu's order: BR, R1, R2, R3 and round; ITU (not offered) goes to BR */
	OK(TXLOCK_NextRegion(REGION_BR, 1) == REGION_EU && TXLOCK_NextRegion(REGION_EU, 1) == REGION_US &&
	   TXLOCK_NextRegion(REGION_US, 1) == REGION_AU && TXLOCK_NextRegion(REGION_AU, 1) == REGION_BR, "order BR R1 R2 R3");
	OK(TXLOCK_NextRegion(REGION_BR, -1) == REGION_AU && TXLOCK_NextRegion(REGION_EU, -1) == REGION_BR,
	   "order backwards");
	OK(TXLOCK_NextRegion(REGION_ITU, 1) == REGION_BR, "ITU is not offered");
	OK(!strcmp(TXLOCK_RegionName(REGION_BR), "BR") && !strcmp(TXLOCK_RegionName(REGION_EU), "R1") &&
	   !strcmp(TXLOCK_RegionName(REGION_US), "R2") && !strcmp(TXLOCK_RegionName(REGION_AU), "R3"), "region names");

	/* 1b. 0.6: each region inside, outside and at its edges, the whole receive range swept at 5 kHz (and 1 kHz at the
	 * edges), through the lock and through PTT */
	for (unsigned g = 0; g < N(REGS); g++) {
		const RegBands_t *G = &REGS[g];
		unsigned bad = 0, badptt = 0;
		const uint32_t edge[4] = { G->lo1, G->hi1, G->lo2, G->hi2 };
		TXLOCK_Set(TXL_HAM, G->r);
		OK(TXLOCK_Region() == G->r, "%s set", G->name);
		for (uint32_t f = FREQ_MIN; f <= FREQ_MAX; f += 500u)
			if ((TXLOCK_Check(f, false, false) == 0) != reg_in(G, f))
				bad++;
		OK(!bad, "%s: sweep 18-1300 MHz allows exactly its bands (%u wrong)", G->name, bad);
		for (unsigned e = 0; e < 4; e++) {
			OK(TXLOCK_Check(edge[e], false, false) == 0, "%s: edge %lu allowed", G->name, (unsigned long)edge[e]);
			uint32_t out = e & 1 ? edge[e] + 100u : edge[e] - 100u;   /* 1 kHz outside */
			OK(TXLOCK_Check(out, true, true) != 0, "%s: %lu just outside refused", G->name, (unsigned long)out);
			uint32_t in = e & 1 ? edge[e] - 100u : edge[e] + 100u;
			OK(TXLOCK_Check(in, false, false) == 0, "%s: %lu just inside allowed", G->name, (unsigned long)in);
		}
		/* never outside the amateur bands, in any region: these are someone else's */
		static const uint32_t NEVER[] = { 15000000u, 15680000u, 16255000u, 12150000u, 40600000u, 46256250u, 9800000u,
		                                  14399000u, 22300000u, 5100000u, 45001250u, 41999000u };
		for (unsigned i = 0; i < N(NEVER); i++)
			OK(TXLOCK_Check(NEVER[i], true, true) != 0, "%s: %lu refused", G->name, (unsigned long)NEVER[i]);
		for (uint32_t f = 13600000u; f <= 48000000u; f += 25000u) {
			bool on = ptt(f, 0);
			if (on != (reg_in(G, f) && TXLOCK_Check(f, false, false) == 0 && RADIO_TxRefusalAt(f) == 0))
				badptt++;
			if (on && !reg_in(G, f))
				badptt++;
			if (on)
				RADIO_EndTx();
		}
		OK(!badptt, "%s: PTT 136-480 MHz keys only inside its bands (%u wrong)", G->name, badptt);
	}
	OK(TXLOCK_Check(14550000u, false, false) == 0, "R3 last: 145.500 allowed");
	TXLOCK_Set(TXL_HAM, REGION_EU);
	OK(TXLOCK_Check(14700000u, false, false) != 0 && TXLOCK_Check(14600000u, false, false) == 0, "R1: 146 yes, 147 no");
	TXLOCK_Set(TXL_HAM, REGION_US);
	OK(TXLOCK_Check(42500000u, false, false) == 0 && TXLOCK_Check(44600625u, false, false) == 0 &&
	   TXLOCK_Check(22300000u, false, false) != 0, "R2: 425 and 446 yes, 223 no (no 1.25 m path)");
	OK(RADIO_TxRefusalAt(22300000u) != 0, "R2: the radio refuses 223 MHz too");

	/* the rest is BR, the default */
	TXLOCK_Set(TXL_HAM, REGION_BR);
	for (unsigned i = 0; i < N(ALLOWED); i++)
		OK(TXLOCK_Check(ALLOWED[i], false, false) == 0, "lock allows %lu", (unsigned long)ALLOWED[i]);
	for (unsigned i = 0; i < N(REFUSED); i++)
		OK(TXLOCK_Check(REFUSED[i], true, true) != 0, "lock refuses %lu", (unsigned long)REFUSED[i]);

	/* 2. voice PTT through the radio: keyed and tuned to f inside, PA never on outside */
	for (unsigned i = 0; i < N(ALLOWED); i++) {
		bool on = ptt(ALLOWED[i], 0);
		OK(on && RADIO_State() == RADIO_TX && tuned_freq == ALLOWED[i] && reg30 == 0xC1FE && reg36 != 0x7F,
		   "PTT at %lu keys on %lu", (unsigned long)ALLOWED[i], (unsigned long)tuned_freq);
		RADIO_EndTx();
	}
	for (unsigned i = 0; i < N(REFUSED); i++) {
		bool on = ptt(REFUSED[i], 0);
		OK(!on && RADIO_State() != RADIO_TX && reg36 == 0x7F && reg30 != 0xC1FE && RADIO_TxRefusal(),
		   "PTT at %lu refused (%s)", (unsigned long)REFUSED[i], RADIO_TxRefusal() ? RADIO_TxRefusal() : "allowed!");
		if (on)
			RADIO_EndTx();
	}
	/* high power changes nothing */
	gVfo.power = POWER_HIGH;
	OK(!ptt(15000000u, 0) && ptt(14500000u, 0), "high power: same bands");
	RADIO_EndTx();
	gVfo.power = POWER_LOW;

	/* 3. the real TX frequency: a repeater offset or a split is checked where the radio transmits, not where it hears */
	{
		static const struct { uint32_t rx, tx; int ok; const char *what; } S[] = {
			{ 14700000u, 14760000u, 1, "147.000 +600 kHz" },
			{ 14720000u, 14660000u, 1, "147.200 -600 kHz" },
			{ 14780000u, 14840000u, 0, "147.800 +600 kHz: TX 148.400" },
			{ 14420000u, 14360000u, 0, "144.200 -600 kHz: TX 143.600" },
			{ 43900000u, 44400000u, 0, "439.000 +5 MHz: TX 444.000" },
			{ 43400000u, 42900000u, 0, "434.000 -5 MHz: TX 429.000" },
			{ 43900000u, 43400000u, 1, "439.000 -5 MHz: TX 434.000" },
			{ 14500000u, 16255000u, 0, "RX 145.000, split TX 162.550" },
			{ 14500000u, 44600625u, 0, "RX 145.000, split TX 446.00625" },
			{ 15000000u, 14500000u, 1, "RX 150.000, split TX 145.000" },
			{ 46256250u, 43900000u, 1, "RX 462.5625, split TX 439.000" },
		};
		for (unsigned i = 0; i < N(S); i++) {
			bool on = ptt(S[i].rx, S[i].tx);
			if (S[i].ok)
				OK(on && tuned_freq == S[i].tx && reg36 != 0x7F, "%s: transmits on %lu", S[i].what,
				   (unsigned long)tuned_freq);
			else
				OK(!on && reg36 == 0x7F && reg30 != 0xC1FE, "%s: refused", S[i].what);
			if (on)
				RADIO_EndTx();
		}
		gVfo.tx_freq = 0;
	}

	/* 4. CW (MORSE, CW BEACON through app/rf.c): the same checks on its own TX frequency */
	gVfo.freq = 14500000u;
	gVfo.tx_freq = 15000000u;
	RADIO_Apply();
	OK(!RADIO_CwPrepare() && !RADIO_CwActive() && reg36 == 0x7F, "CW: refused on a 150.000 TX frequency");
	OK(RADIO_CwTxRefusalAt(9800000u) && RADIO_CwTxRefusalAt(16255000u) && !RADIO_CwTxRefusalAt(14500000u),
	   "CW checks: 98.000 and 162.550 refused, 145.000 allowed");
	gVfo.tx_freq = 0;
	RADIO_Apply();
	OK(RADIO_CwPrepare() && tuned_freq == 14500000u, "CW: prepared on 145.000");
	RADIO_EndTx();
	OK(!RADIO_CwActive() && RADIO_State() != RADIO_TX, "CW: ended");

	/* 5. the app interface's guards (what modules.def gives an app as BK4819_WriteRegister / BK4819_SetFrequency) */
	at(14500000u);
	OK(!TXGUARD_Transmitting(), "receiving");
	regs[0x30] = 0x1234;
	TXGUARD_WriteRegister(0x30, 0xC1FE);           /* TX on */
	OK(regs[0x30] == 0x1234, "app: REG_30 TX on refused");
	TXGUARD_WriteRegister(0x30, BK4819_REG30_PA_GAIN);
	TXGUARD_WriteRegister(0x30, BK4819_REG30_MIC_ADC);
	TXGUARD_WriteRegister(0x30, 0x0002);
	OK(regs[0x30] == 0x1234, "app: REG_30 PA, mic ADC and TX DSP bits refused one by one");
	TXGUARD_WriteRegister(0x30, 0xBFF1);           /* receive on, as TEXT's rx_arm and SPECTRUM do */
	OK(regs[0x30] == 0xBFF1, "app: REG_30 receive value allowed");
	regs[0x36] = 0x007F;
	TXGUARD_WriteRegister(0x36, 0xD7FF);
	TXGUARD_WriteRegister(0x36, 0x0080);
	TXGUARD_WriteRegister(0x36, 0x0100);
	OK(regs[0x36] == 0x007F, "app: REG_36 PA bias or PA enable refused");
	regs[0x36] = 0;
	TXGUARD_WriteRegister(0x36, 0x007F);
	OK(regs[0x36] == 0x007F, "app: REG_36 PA off allowed");
	TXGUARD_WriteRegister(0x43, 0x3658);
	TXGUARD_WriteRegister(0x38, 0x5678);
	OK(regs[0x43] == 0x3658 && regs[0x38] == 0x5678, "app: receive registers and the synthesizer allowed on receive");
	TXGUARD_SetFrequency(16255000u);
	OK(tuned_freq == 16255000u, "app: receive anywhere (162.550)");
	TXGUARD_SetFrequency(9800000u);
	OK(tuned_freq == 9800000u, "app: receive anywhere (98.000)");

	at(14500000u);
	OK(RADIO_StartTx() && TXGUARD_Transmitting(), "keyed at 145.000 for the app tests");
	{
		static const uint8_t R[] = { 0x37, 0x38, 0x39, 0x3B, 0x3C };
		for (unsigned i = 0; i < N(R); i++) {
			regs[R[i]] = 0x4242;
			TXGUARD_WriteRegister(R[i], 0x1111);
			OK(regs[R[i]] == 0x4242, "app: REG_%02X refused while transmitting", R[i]);
		}
	}
	TXGUARD_WriteRegister(0x36, 0xFFFF);
	OK(reg36 != 0xFFFF && regs[0x36] != 0xFFFF, "app: REG_36 full power refused while transmitting");
	TXGUARD_WriteRegister(0x71, 0x2000);
	OK(regs[0x71] == 0x2000, "app: a tone register allowed while transmitting");
	{
		const uint32_t keep = tuned_freq;
		for (unsigned i = 0; i < N(REFUSED); i++) {
			TXGUARD_SetFrequency(REFUSED[i]);
			OK(tuned_freq == keep, "app: retune to %lu while transmitting refused", (unsigned long)REFUSED[i]);
		}
	}
	TXGUARD_SetFrequency(14600000u);
	OK(tuned_freq == 14600000u, "app: retune inside the band while transmitting allowed (Doppler)");
	TXGUARD_SetFrequency(43900000u);
	OK(tuned_freq == 43900000u, "app: retune to 439.000 while transmitting allowed");
	RADIO_EndTx();
	OK(!TXGUARD_Transmitting(), "receiving again");

	/* the same during a prepared CW transmission */
	at(14500000u);
	OK(RADIO_CwPrepare() && TXGUARD_Transmitting(), "CW prepared");
	regs[0x38] = 0x4242;
	TXGUARD_WriteRegister(0x38, 0x1111);
	TXGUARD_SetFrequency(15680000u);
	OK(regs[0x38] == 0x4242 && tuned_freq == 14500000u, "app: no synthesizer change during CW");
	RADIO_EndTx();

	/* 4. Hacked Edition v0.2: the refusal in Portuguese, and the whole receive range swept: the lock allows 144-148 and
	 * 430-440 MHz and nothing else, at every 5 kHz */
	OK(TXLOCK_Check(15000000u, false, false) && !strcmp(TXLOCK_Check(15000000u, false, false), "SEM TX: FORA DA FAIXA"),
	   "the refusal reads SEM TX: FORA DA FAIXA");
	{
		unsigned bad = 0;
		for (uint32_t f = FREQ_MIN; f <= FREQ_MAX; f += 500u) {
			bool in = (f >= 14400000u && f <= 14800000u) || (f >= 43000000u && f <= 44000000u);
			if ((TXLOCK_Check(f, false, false) == 0) != in)
				bad++;
		}
		OK(!bad, "sweep 18-1300 MHz: the lock allows only 144-148 and 430-440 (%u wrong)", bad);
	}

	/* 5. the band table (radio/brband.c): a band marked for transmit lies inside the amateur bands, and every band's
	 * edges are inside the receiver's range */
	for (unsigned i = 0; i < BRBAND_Count(); i++) {
		const BrBand_t *b = BRBAND_At(i);
		OK(b->lo <= b->hi && FREQ_OK(b->lo) && FREQ_OK(b->hi), "band %s inside the receiver's range", b->name);
		if (b->flags & BRB_TX)
			OK(TXLOCK_Check(b->lo, false, false) == 0 && TXLOCK_Check(b->hi, false, false) == 0,
			   "band %s marked TX is inside 144-148 / 430-440", b->name);
		else
			OK(TXLOCK_Check(b->lo, false, false) != 0 || TXLOCK_Check(b->hi, false, false) != 0 ||
			   (b->lo >= 14400000u && b->hi <= 14800000u) || (b->lo >= 43000000u && b->hi <= 44000000u),
			   "band %s not marked TX is outside the amateur bands", b->name);
		OK(b->step < RADIO_StepCount && b->tag[0] && b->name[0], "band %s has a step and names", b->name);
		OK(!strcmp(gBrBandNames[i], b->name), "the BAND row's name %u is %s", i, b->name);
	}
	OK(BRBAND_Find(14520000u) && !strcmp(BRBAND_Find(14520000u)->tag, "2M"), "145.200 is 2 M");
	OK(BRBAND_Find(14590000u) && !strcmp(BRBAND_Find(14590000u)->tag, "SAT"), "145.900 is the 2 m satellite segment");
	OK(BRBAND_Find(12150000u) && BRBAND_Find(12150000u)->mod == MOD_AM, "121.500 is airband AM");
	OK(BRBAND_Find(43910000u) && !strcmp(BRBAND_Find(43910000u)->tag, "70CM"), "439.100 is 70 cm");
	OK(!BRBAND_Find(70000000u), "700 MHz is in no band");

	/* 6. AUTO SHIFT (BRBAND_RepeaterShift): every repeater output it shifts gives a transmit frequency the lock allows,
	 * and the radio keys there (and only there) with that split; outside the segments it gives simplex */
	{
		unsigned shifted = 0, wrong = 0;
		for (uint32_t f = FREQ_MIN; f <= FREQ_MAX; f += 1250u) {
			uint32_t o = 1;
			int d = BRBAND_RepeaterShift(f, &o);
			bool seg = (f >= 14600000u && f <= 14740000u) || (f >= 43800000u && f < 44000000u);
			if (!d) {
				if (seg || o != 0)
					wrong++;
				continue;
			}
			shifted++;
			if (!seg || TXLOCK_Check(d > 0 ? f + o : f - o, false, false) != 0)
				wrong++;
		}
		OK(shifted > 0 && !wrong, "repeater shift: %u outputs shifted inside the bands, %u wrong", shifted, wrong);
	}
	{
		uint32_t o;
		OK(BRBAND_RepeaterShift(14673000u, &o) == -1 && o == 60000u, "146.730: -600 kHz");
		OK(BRBAND_RepeaterShift(14709000u, &o) == +1 && o == 60000u, "147.090: +600 kHz");
		OK(BRBAND_RepeaterShift(43910000u, &o) == -1 && o == 500000u, "439.100: -5 MHz");
		OK(BRBAND_RepeaterShift(14552000u, &o) == 0 && o == 0, "145.520: simplex");
		OK(BRBAND_RepeaterShift(43350000u, &o) == 0, "433.500: simplex");
		OK(BRBAND_RepeaterShift(16200000u, &o) == 0, "162.000: no shift outside the amateur bands");
		/* 147.990 + 600 kHz = 148.590 would be outside 2 m: no shift there, and the lock refuses it all the same */
		OK(BRBAND_RepeaterShift(14799000u, &o) == 0, "147.990: no shift (the input would leave 2 m)");
		OK(BRBAND_RepeaterShift(14740000u, &o) == +1, "147.400: +600 kHz, the input 148.000 is the band edge");
		OK(!ptt(14799000u, 14859000u), "PTT on 147.990 with a hand-set +600 kHz does not key");
		OK(ptt(14709000u, 14769000u), "PTT on 147.090 with +600 kHz keys");
		RADIO_EndTx();
		OK(ptt(43910000u, 43410000u), "PTT on 439.100 with -5 MHz keys");
		RADIO_EndTx();
	}

	/* Hacked Edition 0.5, CW ID: it goes out only on a transmission the lock allowed, and only inside 144-148 and
	 * 430-440 MHz, whatever the lock would allow (it is one more check, never one less) */
	{
		unsigned bad = 0, sent = 0;
		for (unsigned i = 0; i < N(ALLOWED); i++)
			OK(MORSE_IdMay("PY2ABC", ALLOWED[i], RADIO_TxRefusalAt(ALLOWED[i]), true, 1000u, 0u, false, 10u),
			   "CW ID at %u: sent", ALLOWED[i]);
		for (unsigned i = 0; i < N(REFUSED); i++)
			OK(!MORSE_IdMay("PY2ABC", REFUSED[i], RADIO_TxRefusalAt(REFUSED[i]), true, 1000u, 0u, false, 10u),
			   "CW ID at %u: not sent", REFUSED[i]);
		for (uint32_t f = 2600000u; f <= 130000000u; f += 1250u) {
			bool may = MORSE_IdMay("PY2ABC", f, RADIO_TxRefusalAt(f), true, 1000u, 0u, false, 10u);
			sent += may;
			bad += may && (RADIO_TxRefusalAt(f) || !((f >= 14400000u && f <= 14800000u) || (f >= 43000000u && f <= 44000000u)));
		}
		OK(sent && !bad, "CW ID swept 26-1300 MHz: only where the lock allows and inside the bands (%u wrong)", bad);
		OK(!MORSE_IdMay("", 14552000u, RADIO_TxRefusalAt(14552000u), true, 1000u, 0u, false, 10u),
		   "CW ID with no callsign: nothing");
	}

	printf("%d checks passed, %d failed\n", passed, fails);
	printf(fails ? "FAILED\n" : "ALL OK\n");
	return fails != 0;
}
