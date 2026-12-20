/* Open-UV5R-Mini: the TX lock. See radio/txlock.h. Frequencies in 10 Hz. */
#include "radio/txlock.h"

typedef struct { uint32_t lo, hi; } Range_t;
#include "service_profile.h"

/* Amateur bands this radio can transmit on (2 m and 70 cm), by region. ITU: the part common to regions 1-3. */
static const Range_t HAM_ITU[] = { { 14400000u, 14600000u }, { 43000000u, 44000000u } };
#if TXLOCK_REGIONS
/* Hacked Edition 0.6: the amateur bands of each region that this radio can transmit on, edges included. The lock is
 * the same for all: only the table changes. 50-54 and 222-225 MHz are amateur bands too, but this radio has no
 * transmit path there (radio.c refuses BAND_220 and everything under 136 MHz has no PA calibration of its own). */
static const Range_t HAM_R2[] = { { 14400000u, 14800001u }, { 42000000u, 45000001u } };   /* Region 2: Americas */
static const Range_t HAM_R1[] = { { 14400000u, 14600001u }, { 43000000u, 44000001u } };   /* Region 1: Europe, Africa */
/* Brazil (Anatel), the default, and Region 3 (Asia, Oceania): 2 m and 70 cm, the same table as the UV-32 Hacked
 * Edition. Everything else the radio hears is receive only. */
static const Range_t HAM_BR[] = { { 14400000u, 14800001u }, { 43000000u, 44000001u } };
#endif

static TxLock_t s_mode = TXL_HAM;
static Region_t s_region = TXLOCK_REGIONS ? (TXLOCK_REGION ? (Region_t)TXLOCK_REGION : REGION_DEFAULT) : REGION_ITU;

bool TXLOCK_RegionFixed(void)
{
	return NRFB_RATED_TX || !TXLOCK_REGIONS || TXLOCK_REGION != 0;
}

bool TXLOCK_Available(TxLock_t mode, Region_t region)
{
	switch (mode) {
	case TXL_LOCKED:
	case TXL_HAM:
		return true;
	case TXL_LOCAL:
	case TXL_HAM_LOCAL:
		return !NRFB_RATED_TX && TXLOCK_LOCAL && TXLOCK_REGIONS && region != REGION_ITU && region != REGION_BR && region < REGION_COUNT;
	case TXL_UNLOCKED:
		return !NRFB_RATED_TX && TXLOCK_UNLOCK != 0;
	default:
		return false;
	}
}

void TXLOCK_Set(TxLock_t mode, Region_t region)
{
	if (!TXLOCK_REGIONS)
		region = REGION_ITU;
	else if (TXLOCK_REGION)
		region = (Region_t)TXLOCK_REGION;
	else if (region >= REGION_COUNT || region == REGION_ITU)   /* ITU is the build without regions */
		region = REGION_DEFAULT;
	s_region = region;
	if (NRFB_RATED_TX && (!TXLOCK_Available(mode, region) || (unsigned)mode >= TXL_COUNT)) {
		s_mode = TXL_LOCKED;
		return;
	}
	s_mode = mode < TXL_COUNT && TXLOCK_Available(mode, region) ? mode : TXL_HAM;
}

TxLock_t TXLOCK_Mode(void) { return s_mode; }
Region_t TXLOCK_Region(void) { return s_region; }

const char *TXLOCK_RegionName(Region_t region)
{
	static const char *const N[REGION_COUNT] = { "ITU", "R2", "R1", "R3", "BR" };   /* Hacked Edition 0.6 */
	return region < REGION_COUNT ? N[region] : "?";
}

Region_t TXLOCK_NextRegion(Region_t r, int dir)
{
	static const uint8_t ORDER[4] = { REGION_BR, REGION_EU, REGION_US, REGION_AU };
	unsigned i = 0;

	while (i < 4 && ORDER[i] != r)
		i++;
	return i == 4 ? REGION_DEFAULT : (Region_t)ORDER[(i + (dir < 0 ? 3u : 1u)) % 4u];
}

/* the region's local service, for names and messages */
static const char *local_name(Region_t region)
{
	switch (region) {
	case REGION_US: return "GMRS";
	case REGION_EU: return "PMR446";
	case REGION_AU: return "UHF CB";
	default:        return "-";
	}
}

const char *TXLOCK_ModeName(TxLock_t mode, Region_t region)
{
	switch (mode) {
	case TXL_LOCKED:   return "LOCKED";
	case TXL_HAM:      return NRFB_RATED_TX ? "VHF/UHF" : "HAM";
	case TXL_LOCAL:    return local_name(region);
	case TXL_HAM_LOCAL:
		switch (region) {
		case REGION_US: return "HAM+GMRS";
		case REGION_EU: return "HAM+PMR446";
		case REGION_AU: return "HAM+UHF CB";
		default:        return "-";
		}
	case TXL_UNLOCKED: return "UNLOCKED";
	default:           return "?";
	}
}

static bool in(const Range_t *r, unsigned n, uint32_t f)
{
	for (unsigned i = 0; i < n; i++)
		if (f >= r[i].lo && f < r[i].hi)
			return true;
	return false;
}

static bool ham(uint32_t f)
{
#if TXLOCK_REGIONS
	switch (s_region) {
	case REGION_US: return in(HAM_R2, 2, f);
	case REGION_EU: return in(HAM_R1, 2, f);
	case REGION_AU:
	case REGION_BR: return in(HAM_BR, 2, f);
	default:        break;
	}
#endif
	return in(HAM_ITU, 2, f);
}

#if TXLOCK_REGIONS && TXLOCK_LOCAL
/* The channel number (0-based) of f on a grid of count channels from base, step apart; or -1. */
static int grid(uint32_t f, uint32_t base, uint32_t step, int count)
{
	if (f < base || (f - base) % step)
		return -1;
	uint32_t n = (f - base) / step;
	return n < (uint32_t)count ? (int)n : -1;
}

/* 0 = a channel of the local service and its rules are kept; "" = not a channel; else why not. */
static const char *local(uint32_t f, bool low_power, bool narrow)
{
	switch (s_region) {
	case REGION_US:      /* GMRS, FCC part 95E */
		if (grid(f, 46256250u, 2500u, 7) >= 0 || grid(f, 46255000u, 2500u, 8) >= 0)   /* 1-7, 15-22 */
			return 0;
		if (grid(f, 46755000u, 2500u, 8) >= 0)                                     /* repeater inputs */
			return 0;
		if (grid(f, 46756250u, 2500u, 7) >= 0) {                                   /* 8-14: 0.5 W, narrow */
			if (!low_power)
				return "GMRS 8-14: LOW PWR";
			if (!narrow)
				return "GMRS 8-14: NARROW";
			return 0;
		}
		return "";
	case REGION_EU:      /* PMR446: 16 channels of 12.5 kHz, 0.5 W */
		if (grid(f, 44600625u, 1250u, 16) < 0)
			return "";
		if (!low_power)
			return "PMR446: LOW PWR";
		if (!narrow)
			return "PMR446: NARROW";
		return 0;
	case REGION_AU: {    /* UHF CB: 80 channels of 12.5 kHz, 476.425-477.4125 MHz. Channels 41-80 sit between the
		                      * first 40, so numbers are not in frequency order: 22 and 23 (476.950, 476.975, data
		                      * only) and their neighbours 61-63 (476.9375, 476.9625, 476.9875, reserved) are refused. */
		if (grid(f, 47642500u, 1250u, 80) < 0)
			return "";
		if (f >= 47693750u && f <= 47698750u)
			return "UHF CB 22/23: DATA";
		if (!narrow)
			return "UHF CB: NARROW";
		return 0;
	}
	default:
		return "";
	}
}
#endif

const char *TXLOCK_Check(uint32_t f, bool low_power, bool narrow)
{
	if (!profile_allows(f))
		return "SEM TX: PERFIL";
	switch (s_mode) {
	case TXL_LOCKED:
		return "SEM TX: TRAVADO";
	case TXL_HAM:
		/* The persisted normal/locked switch is retained. Region never expands
		 * these windows. f is the actual TX carrier after split/offset. */
		if (NRFB_RATED_TX)
			return ((f >= 13600000u && f <= 17400000u) ||
			        (f >= 40000000u && f <= 48000000u)) ? 0 : "SEM TX: FORA DA FAIXA";
		return ham(f) ? 0 : "SEM TX: FORA DA FAIXA";
#if TXLOCK_REGIONS && TXLOCK_LOCAL
	case TXL_LOCAL:
	case TXL_HAM_LOCAL: {
		const char *why;
		if (s_mode == TXL_HAM_LOCAL && ham(f))
			return 0;
		why = local(f, low_power, narrow);
		if (why && !*why) {
			switch (s_region) {
			case REGION_US: return s_mode == TXL_LOCAL ? "NO TX: NOT GMRS CH" : "NO TX: NOT HAM/GMRS";
			case REGION_EU: return s_mode == TXL_LOCAL ? "NO TX: NOT PMR446" : "NO TX: NOT HAM/PMR";
			default:        return s_mode == TXL_LOCAL ? "NO TX: NOT UHF CB" : "NO TX: NOT HAM/CB";
			}
		}
		return why;
	}
#endif
	case TXL_UNLOCKED:
		return TXLOCK_UNLOCK ? 0 : "SEM TX: TRAVADO";
	default:
		(void)low_power;
		(void)narrow;
		return "SEM TX: TRAVADO";
	}
}
