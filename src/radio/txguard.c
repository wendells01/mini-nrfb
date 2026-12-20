/* Open-UV5R-Mini, Hacked Edition: the app interface's guards on the transmitter. See radio/txguard.h. */
#include "radio/txguard.h"
#include "radio/txlock.h"
#include "driver/bk4819.h"
#include "radio/radio.h"

/* REG_30 bits that put the chip in transmit: PA gain stage, microphone ADC, TX DSP (driver/bk4819.h) */
#define TX_BITS30 ((uint16_t)(BK4819_REG30_PA_GAIN | BK4819_REG30_MIC_ADC | (1u << 1)))

bool TXGUARD_RegAllowed(uint8_t reg, uint16_t v, bool transmitting)
{
	switch (reg) {
	case 0x30:
		return (v & TX_BITS30) == 0;
	case 0x36:
		return (v & 0xFF80u) == 0;        /* no PA bias (bits 15-8), PA enable (bit 7) clear */
	case 0x37:
	case 0x38:
	case 0x39:
	case 0x3B:
	case 0x3C:
		return !transmitting;
	default:
		return true;
	}
}

bool TXGUARD_Transmitting(void)
{
	return RADIO_State() == RADIO_TX || RADIO_CwActive();
}

void TXGUARD_WriteRegister(uint8_t reg, uint16_t value)
{
	if (TXGUARD_RegAllowed(reg, value, TXGUARD_Transmitting()))
		BK4819_WriteRegister(reg, value);   /* else dropped: nothing an app can read back says it was refused */
}

void TXGUARD_SetFrequency(uint32_t freq_10hz)
{
	if (RADIO_State() == RADIO_TX) {
		/* the synthesizer is the transmitter's now: only where the radio would start this transmission itself */
		const char *why = RADIO_CwActive() ? RADIO_CwTxRefusalAt(freq_10hz) : RADIO_TxRefusalAt(freq_10hz);
		/* Retuning a live PA does not reselect the front end or bias. */
		if (NRFB_RATED_TX && freq_10hz != (gVfo.tx_freq ? gVfo.tx_freq : gVfo.freq))
			return;
		if (why)
			return;
	}
	BK4819_SetFrequency(freq_10hz);
}
