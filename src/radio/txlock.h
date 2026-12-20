/* Open-UV5R-Mini: where transmit is allowed (the TX lock), chosen on the start-up config page (app/config.c).
 *
 * Modes: LOCKED (no transmit), HAM (the amateur bands), LOCAL (the region's personal radio service: GMRS in the US,
 * PMR446 in Europe, UHF CB in Australia), HAM+LOCAL, UNLOCKED (anywhere the radio has a transmit path). The default is
 * HAM (AGENTS.md rule 5). Whatever the mode, transmit also needs a transmit path (radio.c) and calibration.
 *
 * Build switches (features.mk):
 *   TXLOCK_REGIONS 0  nothing region specific in the image: only LOCKED, HAM on the bands common to all three ITU
 *                     regions (144-146, 430-440 MHz) and UNLOCKED.
 *   TXLOCK_REGION  n  the image is locked to region n (1 US, 2 EU/UK, 3 AU, 4 BR); 0 = chosen on the config page.
 *   TXLOCK_UNLOCK  0  no UNLOCKED mode in the image.
 *
 * Hacked Edition 0.6: the region is the AMATEUR region and is chosen in the menu (SISTEMA, REGIAO), with a warning
 * to confirm: BR (the default), R1 (Europe/Africa, the EU entry), R2 (the Americas, the US entry), R3 (Asia/Oceania,
 * the AU entry). The lock stays: transmit is only ever inside the amateur bands of the region chosen. The local
 * services are not in this image (TXLOCK_LOCAL 0), so no region opens anything outside the amateur bands.
 *
 * The local services have their own rules (licence, power, type approval, fixed antenna). The radio checks the
 * channel, bandwidth and power limit below; the rest is the user's responsibility. This radio is not type approved
 * for any of them.
 */
#ifndef RADIO_TXLOCK_H
#define RADIO_TXLOCK_H

#include <stdbool.h>
#include <stdint.h>

#ifndef NRFB_RATED_TX
#define NRFB_RATED_TX 0
#endif
#ifndef TXLOCK_REGIONS
#define TXLOCK_REGIONS 1
#endif
#ifndef TXLOCK_REGION
#define TXLOCK_REGION 0
#endif
#ifndef TXLOCK_UNLOCK
#define TXLOCK_UNLOCK 1
#endif
#ifndef TXLOCK_LOCAL
#define TXLOCK_LOCAL 0                   /* Hacked Edition: no GMRS/PMR446/UHF CB modes, whatever the region */
#endif
#if !TXLOCK_REGIONS && TXLOCK_REGION
#error "TXLOCK_REGION needs TXLOCK_REGIONS=1"
#endif

typedef enum { TXL_LOCKED, TXL_HAM, TXL_LOCAL, TXL_HAM_LOCAL, TXL_UNLOCKED, TXL_COUNT } TxLock_t;
/* Hacked Edition 0.6: US = amateur Region 2, EU = Region 1, AU = Region 3 (the numbers stay, they are saved) */
typedef enum { REGION_ITU, REGION_US, REGION_EU, REGION_AU, REGION_BR, REGION_COUNT } Region_t;   /* BR: Hacked Edition, Anatel */

#define REGION_DEFAULT REGION_BR   /* Hacked Edition: when the region is chosen in the menu and none was saved */

void        TXLOCK_Set(TxLock_t mode, Region_t region);   /* out-of-range or unavailable values fall back */
TxLock_t    TXLOCK_Mode(void);
Region_t    TXLOCK_Region(void);
bool        TXLOCK_RegionFixed(void);                     /* the build decides the region */
bool        TXLOCK_Available(TxLock_t mode, Region_t region);
const char *TXLOCK_ModeName(TxLock_t mode, Region_t region);
const char *TXLOCK_RegionName(Region_t region);
/* Hacked Edition 0.6: the region after r in the menu's order BR, R1, R2, R3 (dir < 0: before) */
Region_t    TXLOCK_NextRegion(Region_t r, int dir);
/* Why transmit on f (10 Hz) is not allowed in the current mode, or 0 if it is. */
const char *TXLOCK_Check(uint32_t f, bool low_power, bool narrow);

#endif
