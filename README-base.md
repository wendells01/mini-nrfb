# Open-UV5R-Mini, Hacked Edition

Hacked Edition by PU2TQF.

**Site:** manual, instalação pelo navegador e versões em <https://mini.moretes.com/>.
**Website (English):** manual, browser installer and releases at <https://mini.moretes.com/en/>.
**Sitio (español):** manual, instalación desde el navegador y versiones en <https://mini.moretes.com/es/>.

**Português.** Firmware aberto para o Baofeng UV-5R Mini, ajustado para o radioamadorismo no Brasil: transmite só
em faixas de radioamador (de fábrica as do Brasil, 144-148 e 430-440 MHz; desde a 0.6 dá para escolher a região de
radioamador em MENU 0 9 8), recebe tudo o que o rádio escuta. Desde a 0.5 a tela fala português (o padrão), inglês ou
espanhol: MENU 0 9 7. Detalhes de cada versão abaixo, em inglês; o mapa de teclas está em
[docs/teclas-v0.4.md](docs/teclas-v0.4.md).

**English.** An open firmware for the Baofeng UV-5R Mini, set up for amateur radio in Brazil: it transmits only on
amateur bands (Brazil's by default, 144-148 and 430-440 MHz; since 0.6 the amateur region is chosen in MENU 0 9 8) and
receives everything the radio can hear. Since 0.5 the screens are in Portuguese (the
default), English or Spanish: MENU 0 9 7. What each version brings is below.

**Español.** Un firmware abierto para el Baofeng UV-5R Mini, preparado para la radioafición en Brasil: transmite
solo en bandas de radioaficionado (de fábrica las de Brasil, 144-148 y 430-440 MHz; desde la 0.6 la región de
radioaficionado se elige en MENU 0 9 8) y recibe todo lo que el radio escucha. Desde la 0.5 la pantalla está en portugués (por
defecto), inglés o español: MENU 0 9 7. Lo que trae cada versión está abajo, en inglés.

## About this fork

This is a fork of [Open UV-5R Mini](https://github.com/MegaTheLEGEND/Open-UV5R-Mini) by MegaTheLEGEND and its
contributors, set up for amateur radio in Brazil. All the credit for the firmware goes to them. It keeps their licence,
MIT with the Commons Clause and a credit condition ([LICENSE.md](LICENSE.md)): you may use, change and share it, you
may not sell it, and anything you share from it must credit Open UV-5R Mini and link to the original repository.

What this fork changes, on top of upstream:

- **Transmit only on amateur bands.** By default Brazil's, 144-148 MHz and 430-440 MHz. Since 0.6 the AMATEUR region is
  chosen in MENU 0 9 8 (`REGION=0`), with a warning to confirm ("operate only within your licence"): BR, R1 (144-146,
  430-440), R2 (144-148, 420-450) or R3 (144-148, 430-440). The lock stays, only the table changes. There is no UNLOCKED
  mode and no local service (GMRS, PMR446, UHF CB; `TXLOCK_LOCAL 0`). Receive is unchanged: everything the radio can
  hear.
- **No FM broadcast transmitter.** It is forced off in `features.mk`, whatever make is given.
- **Apps cannot get around it.** The raw BK4819 calls of the app interface go through guards
  ([src/radio/txguard.h](src/radio/txguard.h)): no app can turn the PA on, put the chip in transmit, or move the
  transmitter out of the bands. Every transmission (PTT, repeater offset or split, CW, tones, APRS) is checked on the
  frequency it really goes out on.
- `tests/txguard_host.py` checks all of this on the PC, and `tests/macos/` lets the host tests run on a Mac.

Version 0.2 adds, without touching the rules above:

- **Screens in Brazilian Portuguese.** Menus, notes, help and the transmit refusals (`SEM TX: FORA DA FAIXA`). The
  font has no accents, so there are none. Menu names stay English inside, so the settings link and the web page still
  find them.
- **A new look.** Darker background, brighter text, a blue accent, easier to read in the sun.
- **Top bar with an S-meter** (S9 = -93 dBm on VHF/UHF) and the battery in percent.
- **The band on each side of the main screen** (2M, 70CM, AER, MAR, WX, PMR...).
- **Start screen** with the radio's name (HACKED until you give it one, since 0.4.1), the bands, and the first four notes of Beethoven's Fifth followed by V in CW. MENU ›
  SYSTEM › ABERTURA turns the sound or the whole screen off.
- **DESVIO AUTO** (auto shift): on 146.000-146.995 the VFO proposes -600 kHz, on 147.000-147.400 +600 kHz, on
  438-440 MHz -5 MHz, simplex elsewhere. Only a proposal: the TX lock still checks the frequency on PTT. There is no
  automatic tone, Brazilian repeaters don't share a CTCSS; use TONE SCAN.
- **FAIXA** (band) in MENU › SCAN: pick airband, 2 m, marine, NOAA, 70 cm, PMR446 and others, and the VFO goes there
  with the right mode and step. **VARRE FAIXA** keeps a VFO scan inside the band it starts in.
- **APPS by group**: radio, scan, listen, tools, system. App numbers don't change.

Version 0.2.1 fixes what showed up on the radio:

- **A steady S-meter.** With DW on it flipped between S6 and S7 several times a second, because it showed whichever
  side the radio had just looked at. Now it shows the side that is really receiving, holds the reading for 1.5 s when
  the signal goes, then clears. With the squelch closed under DW or scan it stays blank. Readings are averaged over
  250 ms, rise at once, fall 3 dB a step, and the top bar is redrawn only when the text changes
  ([src/ui/smeter.c](src/ui/smeter.c), `tests/smeter_host.py`).
- **INFO SISTEMA readable.** Values no longer run into their labels, the build name is shown whole, and the rows are
  in Portuguese (`972 USADOS`, `TRAVA RADIOAMADOR BR`).
- **The rest in Portuguese.** Task manager, HEARD, weather and FM radio screens and help, menu values such as
  `VFO: NENHUMA`, and `1 ITEM` in the singular.
- `tools/radio_update.py shelf` puts apps on the external flash over the cable, as the Apps page does.

Version 0.2.2 fixes texts found by going through every screen of 0.2.1 on the radio over the cable:

- **Top bar texts no longer run into the title.** The right text keeps one character's gap or is left out; `16/71`
  becomes `16` after a long section name (`VARREDURA   16`). The help's title is the screen it is about.
- **The version is shown.** SOBRE, its row on the first menu page and INFO SISTEMA show `0.2.2`; the commit stays on
  the BUILD line.
- **Menu values.** TAREFAS says `APERTE MENU`, FAIXA shows the band the VFO is in, SALVAR CANAL says `NOVO`/`USADO`,
  a one-item section shows `42` and not `42-42`.
- **Help texts that fit.** Portuguese key names (`SETAS`, `SEGURE`) are read as keys, no word is cut in half, VOX is
  listed under F as the code does it.
- **Notes stay up.** `SALVO`, which follows most keys, no longer covers `PASSO 25K` or `APP NAO INSTALADO`.
- Smaller: a gap between DW and the S-meter, `ST`/`MONO` in RADIO FM, METEOROLOGIA hints in Portuguese, `EXTERNA` in
  TAREFAS. `tests/hx_text_emu.mjs` reads these texts back from the built image in the emulator.

Version 0.3, "Cara nova", changes only how the screens look; no key does anything new and the TX lock is the same:

- **The main screen in cards.** The side the keys act on is a large card: its badge, `VFO · 2M` or the channel and
  its zone, RX and the S-units at the right, the frequency in smooth 20-pixel digits with the last two smaller
  (`146.520 00`), and chips in fixed places for mode, tone, shift and power. The other side is a compact card on one
  line. **SEM TX** in amber takes the power chip's place on any frequency outside 144-148 and 430-440 MHz.
- **A 20-segment S-meter** on the card, with a peak mark that stays 2 s. It follows the same steady reading as 0.2.1:
  held 1.5 s, blank under DW or scan with the squelch closed (`tests/smeter_host.py`).
- **Top bar:** the radio's name in the middle and the battery's percentage in its outline, green from 80 %, amber
  from 31 %, red below.
- **A hints bar** at the bottom of the main screen and the menu, with the keys that work now (`MENU  0-9 Freq  # F`);
  a message covers it for 3 s.
- **Transmitting** shows its own screen: the time, the microphone meter and the TOT bar (`de 2:00`, the last seconds
  in red). **A refused PTT** says why in full, for as long as PTT is held and 3 s after: `450,000 MHz está fora das
  faixas de radioamador do Brasil (144-148 e 430-440 MHz).`
- **A box for the held-digit shortcuts** (1 step, 2 A/B, 3 VFO/MR, 6 power, 7 VOX, 8 dual watch, 9 monitor) with the
  new value.
- **Lowercase and accents** in the 5 x 7 font, and the frequency in **HX Digitos**, a tightened rendering of
  JetBrains Mono Bold made by `tools/mkfont4.py` (SIL Open Font License 1.1, [docs/THIRD-PARTY.md](docs/THIRD-PARTY.md)).
- **Themes:** MENU › SISTEMA › TEMA picks Escuro, Dia, Noite vermelha, Cyber or one of ten single-colour tints. The
  palette has 14 colours now (theme record version 4; the 10-colour record of 0.2 is still read).

The card layout is inspired by the layout of Ferrite (ferritefw.dev); none of its code or assets are used. The plan
and the mock-ups are in [docs/ferrite-estudo.md](docs/ferrite-estudo.md).

Version 0.3.1 fixes what a test of 0.3 on the radio found; the TX lock is the same:

- **Bluetooth stays as you set it.** NEAR RPTRS turned MENU › BLUETOOTH to LIG and saved it, and the link never went
  off. An app that turns the link on now gets it for itself: on by itself, off by itself 5 minutes after it is left
  alone. Only the menu and BT SERIAL's 9 change the setting.
- **`#` reaches the apps.** Inside an app a tap on `#` is the app's `#` (CALC `# CLEAR`, HAM REF, GLASS, MDC ID);
  **holding** `#` is F, so F+UP and F+DOWN still send `#` and `*`. RADIO FM's volume is on `*` and `#`, and its hints
  say so. The updater still asks for the physical MENU key.
- **SALVO only after a change.** Leaving the menu, the help or A/B with nothing changed no longer says SALVO.
- **Help:** `SETAS MAIS EXIT VOLTA` at the bottom, and `SEGURE EXIT`, `SEGURE LAMP` kept on one row, with what they do
  on the next.
- **Apps in Portuguese:** names and title bars (MARITIMO, ESPECTRO, ESPECTRO+, CASCATA, LISTA FREQ, MEDIDOR, ANTENA,
  CRONOMETRO, REF RADIOAM, NIVEL, BUSCA BLE, INFO BT, REPETIDORAS, CANAIS, CALCULADORA, METRONOMO, ZONAS and others),
  and the text at the right of a title bar too (`RX ONLY` is `SO RX`).
- **APPS groups:** ESPECTRO+ under VAR, ZONAS under RAD with CANAIS, SAT, MPT 1327 and MDC ID under ESC.
- **The battery's percentage in its outline on every screen**, not only the main one (the volts still go as text).
  The radio's name stays on the main screen: the other screens have their title there.
- Apps (local changes to the community apps, not sent upstream): BT INFO 1.4 (`SCAN ADVERTISE` ran into the next
  line), MPT 1327 0.3 (hint in Portuguese, 21 columns), ENH SPECTRUM 0.7 (its own title, `ESPECTRO+`). RADIO FM 2.2.
- The S-meter was checked and left as it is: RSSI / 2 - 160 dBm (the BK4819's scale), S9 = -93 dBm, 6 dB a unit. A
  noise floor read at -88 to -90 dBm is above S9 on that scale, so S9 is the right reading for it; the question is why
  the receiver sees that much (the PC cable on the K1 plug is the first suspect).

Version 0.4, "Teclas novas", changes the keys and the menu; the TX lock is the same, and so is the record of
settings (channels, settings and BUTTON MAP survive the update). The full map, old key to new key on every screen, is
in Portuguese in [docs/teclas-v0.4.md](docs/teclas-v0.4.md):

- **No F key.** Its jobs are held digits (0.7 s): 1 spectrum, 2 power, 3 squelch, 4 dual watch, 5 tones, 6 step,
  7 VOX, 8 reverse, 9 monitor, 0 FM radio. `*` held is the tone scan, V/M held copies a channel to the VFO (in the
  VFO: SALVAR CANAL), A/B held opens the quick settings. Everything is also a fixed row of the menu.
- **MENU is the quick settings** of the active side, one digit each: 1 squelch, 2 power, 3 mode, 4 tones, 5 shift,
  6 step, 7 watch, 8 save to a channel, 9 battery save. **MENU 0 is MAIS**, the whole menu in nine groups
  (VARREDURA, CANAIS, UTILIDADES, ESCUTA, BLUETOOTH, APPS, TELA E SOM, TRANSMITIR, SISTEMA). Paths are fixed:
  MENU 0 8 2 1 is always VOX, and the title bar shows the path of the selected row. ▲ ▼ still browse, EXIT goes back
  one level.
- **`=` scans** (tap: start / stop; held: monitor), **`#` held locks the keys**, `#` tapped is the help. BUTTON MAP
  still overrides `=`, A/B, V/M and MENU when a job is chosen there (it shows `PADRAO` when none is).
- **In an app nothing changes**: `#` tapped is the app's, `#` held is F for F+UP / F+DOWN, `*` held locks.
- The hints bar and the help screens say the new keys; the held-digit box says `Segure 8` and the new value.
  `tests/keymap_host.py` checks that no key does two things on a screen, that every job of the old F can still be
  reached and that every row of the old menu is in the new one.

The key scheme and the numbered menu are inspired by Ferrite (ferritefw.dev); none of its code or assets are used.

Version 0.4.1 makes the image the same for everyone: nothing in it belongs to one station.

- **Start screen:** `HACKED` large with `HX EDITION`, the bands and the version. Give the radio a name in MENU 0 ›
  SISTEMA › NOME RADIO (your callsign, for instance) and the start screen shows it large instead, with
  `HX HACKED EDITION` under it. Up to 6 characters it is the big font, up to 10 the medium one, 12 at most.
- **Top bar:** the name you gave the radio, its first 6 characters; `HACKED` (dim) while the radio still has the
  name it made up for itself on the first start (two words and a number, as `WOLF BEAR 12`). That made-up name is
  still what Bluetooth shows until you change it.
- **SOBRE:** `HACKED EDITION` and the credit `POR PU2TQF` on their own lines; version, build and radio moved down
  one row.
- No callsign, grid, city, channel list, repeater list, address or e-mail is built into the firmware. Channels and
  settings stay the ones on your radio: the update does not touch them.

Version 0.5 adds a third slot, a better scan and the screens in three languages; the TX lock, the updater's
physical MENU confirmation and the channels and settings on the radio are untouched (a new record of its own keeps
what 0.5 adds, and a radio coming from 0.4 starts with the defaults, which behave as 0.4 did):

- **Slot C and triple watch** (MENU 7, VIGIA). C is a third VFO or channel to listen to: the single receiver looks
  at A, B, A, C (250 ms on the active slot, 120 ms on each other one, of which the first 40 ms are the synthesizer's
  settle time). The keys and PTT act on A and B; `C = ATIVO` copies the active slot into C and `TROCA C` swaps them,
  which is how C is edited or used to transmit. A slot can be muted (watched, a signal only noted as `C: SINAL`) or
  turned off. Battery save's duty cycle and dual watch keep their 0.4 timing.
- **A better scan.** By list (MENU 0 1 9: the side's zone, the channels marked for scan, or all), a priority channel
  looked at every 2 to 15 s while listening or scanning (MENU 7 7 and 7 8; any key or PTT ends it), and the last four
  stops shown in place of the other card while scanning (`ACHADOS 2`, frequency or channel, and how many times).
- **Mini spectrum** (MENU 0 7 1 7, LAYOUT): 30 bars around the frequency in place of the other card, only with no
  watch, no scan and nothing received.
- **Battery.** The percentage no longer jumps: it moves only after the reading has stayed 2 points away for 10 s
  (30 s up, 10 s on the charger), so the v0.2.2 swings are gone (`tests/battfilt_host.py`). **Low power screen**
  (MENU 0 7 1 8): an amber frame and the main screen redrawn twice a second at most; automatic under 20 %.
- **CW ID** (MENU 0 8 9): your callsign in Morse at 20 WPM after PTT is released, every 5 to 30 min. Empty by
  default, and nothing is sent while it is empty. Only inside 144-148 and 430-440 MHz, through the same TX path and
  TX lock as the PTT-ID tones (`tests/cwid_host.py`, and `tests/txguard_host.py` checks that it never keys outside
  the bands).
- **TAREFAS** shows the CPU as work only: it read 99 % because the main loop runs every 2 ms and a tick spent most of
  that spinning in waits (the BK4819's and the keypad's settle times, a probe's 3 ms). Those are now counted apart
  (`CPU x% ESPERA y%`). App names in the chosen language.
- **Portuguese, English, Spanish** (MENU 0 9 7, IDIOMA / LANGUAGE): menus, help, hints bars, messages, the reasons
  PTT did not transmit, quick settings, the MAIS groups and app names and titles. Portuguese stays the default, also
  for a radio that is updated. The tables live in flash ([src/ui/lang.c](src/ui/lang.c)); the font gained Ñ, ¡ and
  ¿. `tests/lang_host.py` checks every text in the three languages against the widths it has to fit.
- App interface: one function added at the end, `LANG_Pt`, so apps can show their texts in the chosen language. The
  apps on the shelf keep working as they are; nothing needs rebuilding.
- RAM: `__bss_end` 0x21C28 of 0x22000 (984 bytes left); the RDS page now keeps a sum of each line instead of a copy.

Status: version 0.2 runs on my own radio (NRFB V0.05, HW 1.7). 0.2.1 was gone through screen by screen on it over the
cable; 0.3 was tested on it, and 0.3.1 fixes what that found. 0.4 is tested on the PC so far (`python3 tests/ui_preview.py`
draws every new screen, `python3 tests/keymap_host.py` checks the keys). 0.5 is tested on the PC and in the emulator,
not yet on a radio.

### Flashing (only with the cable)

Use the K1 two-pin cable (the USB-C socket only charges) and the Python flasher. **On an NRFB V0.05 radio, do not use
the web flasher:** it has left radios with a black screen ([issue 51](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/51)).

1. Find out which radio you have (below, "Which radio"). Use only the file made for it: an NRFB V0.05 radio that gets
   a V0.04 file does not start again.
2. Back up first: the CHIRP image and a read of the calibration ([docs/TESTING.md](docs/TESTING.md)).
3. Charge the battery. Radio off, hold **PTT-A** and **`=`**, switch it on, let go at `UPDATE...`.
4. Flash, for NRFB V0.05:

   ```sh
   make ufw-nrfb05 TOOLCHAIN=<pi32v2-llvm>/bin
   python3 tools/uv5r_flasher.py --cli --radio nrfb05 --port /dev/cu.usbserial-XXXX \
       --stock firmware/stock-nrfb-v0.05-hw1.7.ufw --firmware build/open-uv5r-mini-nrfb-v0.05.ufw
   ```

   Don't touch the radio or the cable until it restarts. If it stops part way, take the battery out and back in,
   switch on with no keys held and run the same command again (it picks up at 9600 baud).
5. Before you transmit, MENU › ABOUT › 1 must say `CALIB OK`.

### Back to the stock firmware

The same cable and command, with MM9PDY's to-stock patch in place of our file:

```sh
python3 tools/uv5r_flasher.py --cli --radio nrfb05 --port /dev/cu.usbserial-XXXX \
    --stock firmware/stock-nrfb-v0.05-hw1.7.ufw --firmware firmware/uv5rmini-fw-to-stock-nrfb-v0.05-hw1.7-1.1.2.patch.json
```

Neither file is in this repo (they hold Baofeng's code). The stock file is linked under "Which radio" and checked by
its SHA-256; the patch is in MM9PDY's
[releases/baofeng-uv5rmini/to-stock](https://github.com/pskillen/mm9pdy-firmware/tree/main/releases/baofeng-uv5rmini/to-stock).
Put both in `firmware/`. `make ufw-nrfb05` needs them too: it builds our file on top of stock with that patch's loader.

---

What follows is the upstream README.

Open-source firmware for the **Baofeng UV-5R Mini** (NRF kind, stock V0.27), written in C and built only with open
tools. The idea is the same as the UV-K5's open firmware: a radio you can change yourself.

## Flash it from your browser

**[Open the web flasher](https://megathelegend.github.io/Open-UV5R-Mini/flash.html)** in Chrome or Edge on a computer. Pick the apps
you want, plug in the K1 cable, and it builds the firmware and puts it on the radio. There is nothing to install. After that,
[the Apps page](https://megathelegend.github.io/Open-UV5R-Mini/remote.html#apps) adds, updates and removes apps over the cable or
Bluetooth, and you can [make your own](docs/MAKE-APPS.md) there too.

**If you like the project, please star this repo.** It helps other people with this radio find it.

**Release 1.0.26 is not a finished radio.** Our build runs on one radio: screen,
every key, receive and squelch, transmit, the apps, FM broadcast and the Bluetooth scanner were each checked on it.
Much else is tested on the PC only ([docs/ROADMAP.md](docs/ROADMAP.md) says
which). No build is known to be safe to flash. Before you try it, read [docs/TESTING.md](docs/TESTING.md) and be
ready to open the case and use the ROM rescue route.

The firmware is our own code plus third-party code whose licence allows it ([docs/THIRD-PARTY.md](docs/THIRD-PARTY.md)):
JieLi's Apache-2.0 libraries for the FM receiver, audio and Bluetooth. Baofeng's stock firmware is used only as a
reference for how the hardware works; none of it is in this repo or in our builds.

## Which radio

**The firmware is made for radios whose MENU › Radio Info says `Hardware:V1.7`.** A `V1.0` radio that shipped with
stock NRF `V0.26` has its own build (`nrfhw10`, `make ufw-nrfhw10 ENABLE_SWAP_PTT=1`, or V1.0 and V0.26 on the web
page). **Nobody has run it on a radio yet, so flash it at your own risk.** What differs on such a radio
([issue 43](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/43), [issue 62](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/62)):

- Its app slot is 128 bytes shorter than V0.27's. The build keeps the voice and tone files where V0.26 has them. A
  build for V0.27 (`V1.7`) does not, so don't flash that one onto it.
- The two PTT buttons are the other way round (the build swaps them), and update mode is PTT-B + `=`.
- It uses its own stock file, `stock-nrf-v0.26-hw1.0.ufw`, from the
  [stock files folder](https://mega.nz/folder/R25ngQJK#OpOpTyoHMnsCIPoTMHCykw), with the loader of the V0.27 patch.
  We assembled that file from a flash dump of a V0.26 radio; Baofeng publishes none that we know of. The page downloads
  it, and the Stock choice puts it back.

A `V1.0` radio that shipped with `V0.27` takes the normal NRF build (people report on
[issue 43](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/43) that it works). Its PTT buttons need swapping
([issue 62](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/62)), and the page turns the swap on. Going back to stock
with the page's V0.27 file, which is V1.7's, is expected to leave them reversed. If yours shows another version, say so on issue 43 first.

There are two kinds of UV-5R Mini with `Hardware:V1.7`: the same radio with two builds of the stock firmware. To see
which one you have:
- **MENU › Radio Info** shows the Firmware line.
- Switch the radio off, then hold **8** while you switch it on. For about a second the screen shows the suffix.

| Suffix | Firmware | Stock file | Status here |
| --- | --- | --- | --- |
| `5RMINI NRF` | `V0.27` | [stock-nrf-v0.27-hw1.7.ufw](https://mega.nz/folder/R25ngQJK#OpOpTyoHMnsCIPoTMHCykw) | the kind our firmware is tried on |
| `5RMINI NRFB` | `V0.04` | [stock-nrfb-v0.04-hw1.7.ufw](https://mega.nz/folder/R25ngQJK#OpOpTyoHMnsCIPoTMHCykw) | builds (`make ufw-nrfb`, and on the web page), runs on one radio: someone flashed it from the web page, it starts and its calibration reads OK ([issue 1](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/1), 2026-12-03) |
| `5RMINI NRFB` | `V0.05` | [stock-nrfb-v0.05-hw1.7.ufw](https://mega.nz/folder/R25ngQJK#OpOpTyoHMnsCIPoTMHCykw) | builds (`make ufw-nrfb05`, and on the web page). Users report it works; one radio got stuck after flashing 1.0.24 ([issue 51](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/51)) |

**On an NRFB radio, check whether it shipped with V0.04 or V0.05.** A V0.05 radio that is sent the V0.04 file erases
its firmware and does not start ([MM9PDY's recovery notes](https://github.com/pskillen/mm9pdy-firmware/blob/main/docs/baofeng-uv5rmini/recovery.md)).
Our firmware is the same on both and shows V0.04 on both.

NRFB's `VM` area (JieLi SDK state) sits 4 KB further on, so **never flash a file made for one kind onto the other**.
The web flasher (both kinds) and `tools/setup.py` accept only the stock file whose SHA-256 they know.

The stock files are unofficial copies shared by a third party, the same ones
[Codeplug Studio](https://codeplug.mm9pdy.net) links to. This repo only links to them.

## What 1.0.26 has

| Part | State |
| --- | --- |
| Receive: frequency entry, squelch, S-meter, audio | **works on a radio** (2026-11-21) |
| Screen and keypad: A and B together, icons, menu in sections, typing text on the keypad | **works on a radio** |
| Transmit, with a TX lock (ham bands by default; GMRS / PMR446 / UHF CB by region; unlocked) | **transmits on a radio** (2026-11-24); the roger beep, DTMF sidetone and PTT-ID on a channel **work on a radio** since 1.0.26; VOX written, not tried |
| AM with AM FIX (less distortion), and SSB as USB, receive only | AM as stock; AM FIX and USB since 1.0.5; the airband audio register fixed in 1.0.26 (tried on a radio, issue 60); USB PC-tested |
| Each VFO (A, B) with its own squelch | PC-tested |
| Broadcast FM in the VFO: tune to 87.5–108 MHz and it plays on the chip's FM receiver (WFM), back on the BK4819 when tuned away | **works on a radio** |
| Channels, A/B, scanning, CTCSS/DCS, DTMF, battery save and sleep, saving settings the stock way | written the stock way; PC-tested, not all tried on a radio |
| Dual watch | **works on a radio** |
| WATCH MODE (one or both VFOs shown), key lock (hold `*`), scan (hold `#`) | since 1.0.25; **works on a radio** |
| Screen BRIGHTNESS (100, 50, 25, 10 %) and a fade-out at the timeout and at switch-off; a restart at once if the radio is switched on again during it | since 1.0.26; **works on a radio** |
| Scan through the whole receive range, UP/DOWN to change direction | since 1.0.26; **works on a radio** |
| Home apps (SIMPLE HOME): an app as the home screen, settings and scan for apps | since 1.0.26; **works on a radio** (the `=` monitor key too) |
| Screen colors and uploaded fonts (THEME) | since 1.0.25; tried through the cable monitor only |
| Crash handling: watchdog restart, a note on what crashed, a safe start after early restarts in a row | PC-checked only |
| Cable update mode (PTT-A + `=` at power-on), so the radio can be flashed again | **works on one radio at 9600** (2026-11-22), ours in and stock back, both ways |
| Web builder and flasher (build in the browser, flash over Web Serial) | **flashed one radio from stock to ours** (2026-11-27) |
| CHIRP programming, over the cable or Bluetooth | CHIRP's own UV-5R Mini driver works against ours on the PC (`tests/chirp_host.py`); not yet on a radio |
| Apps: spectrum, signal meter, channel book, snake; system info | **work on a radio** (2026-11-24) |
| FM broadcast radio app, with RDS | **plays on a radio** (2026-11-26); RDS decodes, weakly |
| APRS (beacon out, packets in); sub-GHz remotes (receive only) | written, PC-tested; the sub-GHz receiver saw a remote on a radio but couldn't decode it |
| Text messages to other radios (TEXT); an AES research mode with servers and channels, for a dummy load only | written, PC and emulator tested; not on a radio |
| Bluetooth (BLE): scanner, beacon, info | **work on a radio** (2026-11-27) |
| Bluetooth (BLE): serial link, CHIRP over Bluetooth, pairing | pairing by code, the remote control and reconnecting **work on a radio** with a PC (2026-11-30), not yet tried with a phone. CHIRP over Bluetooth: PC- and emulator-tested only |
| Updates in parts into a running radio (single apps, system patches) by cable or Bluetooth; task manager ([docs](docs/PATCH-UPDATE.md)) | **used on a radio** |
| Apps added later kept in the external flash | since 1.0.8; PC- and emulator-tested only |
| Apps up to 48 KB, and apps that play sound (decoded P25 and NXDN voice) | since 1.0.10; PC- and emulator-tested only |
| Modes from apps: MODULATION can be P25, NXDN48 or NXDN96, decoded on the main screen | since 1.0.11; emulator-tested only |
| MODULATION can be APRS: stations and messages on the main screen, the beacon from there | new in 1.0.12; emulator-tested only |
| Settings and power-on picture from the web page (Tools tab) | written, tested in the emulator and the browser only |
| Remote control from a PC over the cable or Bluetooth, also as MCP tools | **works on a radio**; not tried with a phone |
| Clock on the screen, digital voice | to do |

What was tried on a radio was tried on one radio, by one person. Details and the order of work:
**[docs/ROADMAP.md](docs/ROADMAP.md)**.

## What's on the radio

| Menu | What |
| --- | --- |
| CHANNEL, SCAN, TRANSMIT, SYSTEM | the radio's settings, as stock's, numbered on across the sections |
| APPS | FM RADIO, SPECTRUM, SIGNAL METER, CHANNELS, APRS, SUB-GHZ, SNAKE, MORSE, FREQ COPY, WEATHER, HEARD, WATERFALL, FREQ LIST, MARINE, TIMER, HAM REF, TEXT ([docs/TEXT.md](docs/TEXT.md)) |
| Apps to add | BITCHAT, BREAKOUT, CW BEACON, ANTENNA, DODGE, REFLEX, GLASS, LEVEL, SAT, MDC ID, TONECALL, P25 and NXDN (voice on the speaker; they need a wire inside the radio, [RX-WIRE](docs/RX-WIRE.md)), CALC, METRONOME, MINES, AES TEXT (research only, for a dummy load): put into the external flash from the [Apps page](https://megathelegend.github.io/Open-UV5R-Mini/remote.html#apps), source in [UV-5R-Mini-Apps](https://github.com/MegaTheLEGEND/UV-5R-Mini-Apps) |
| BLUETOOTH | BLE SCAN, BT BEACON, BT SERIAL, BT CHIRP, BT INFO ([docs/BLUETOOTH.md](docs/BLUETOOTH.md)), FIND HUB (experimental, off by default, [docs/FINDHUB.md](docs/FINDHUB.md)) |
| ABOUT | name, version, build, radio kind; **1** opens SYSTEM INFO |

Bandwidth (MENU › BANDWIDTH or the BW key) is WIDE, NARROW, or BROADCAST between 64 and 108 MHz. Text (channel
names, call signs) is typed on the keypad as on a phone: 2 = A B C, F switches to numbers. Each app has its own
switch in `features.mk`; the web flasher starts with SUB-GHZ and APRS off, as experimental (Bluetooth is on). Keys, menus
and typing: **[docs/RADIO.md](docs/RADIO.md)**.

## Screenshots

Drawn on a PC by the firmware's own screen code (`python tests/ui_preview.py --screenshots`), 4x size.

| Main screen | Receiving, long channel name on B | Typing a frequency | Broadcast FM in the VFO |
| --- | --- | --- | --- |
| ![Main screen](docs/screenshots/main_idle.png) | ![Receiving](docs/screenshots/main_rx.png) | ![Typing a frequency](docs/screenshots/main_entry.png) | ![Broadcast FM on A](docs/screenshots/main_wfm.png) |

| Channels by name | A long name on two lines |
| --- | --- |
| ![Channels by name](docs/screenshots/main_names.png) | ![Receiving on a named channel](docs/screenshots/main_names_rx.png) |

| Menu: sections | A section, numbered on from the last | Typing a channel name (ABC: letters) | Hidden items (switched on with `=` held) |
| --- | --- | --- | --- |
| ![Menu](docs/screenshots/menu.png) | ![Channel section](docs/screenshots/menu_channel.png) | ![Channel name](docs/screenshots/menu_name.png) | ![Hidden menu items](docs/screenshots/menu_hidden.png) |

| FM radio | Spectrum | Signal meter | Channel book | System info | Snake |
| --- | --- | --- | --- | --- | --- |
| ![FM radio](docs/screenshots/app_fm.png) | ![Spectrum](docs/screenshots/app_spectrum.png) | ![Signal meter](docs/screenshots/app_meter.png) | ![Channel book](docs/screenshots/app_channels.png) | ![System info](docs/screenshots/app_sysinfo.png) | ![Snake](docs/screenshots/app_snake.png) |

## Getting it on a radio

Read [docs/TESTING.md](docs/TESTING.md) first: back up your radio's flash ([how](docs/DUMP.md); it holds your calibration) and know the
rescue route. Then either:

- **The web flasher** (Chrome or Edge on a desktop): <https://megathelegend.github.io/Open-UV5R-Mini/flash.html>
  (the site's front page, <https://megathelegend.github.io/Open-UV5R-Mini/>, says what the project is). It builds
  the firmware in your browser with the switches you pick, fetches the stock file and MM9PDY's loader patch itself,
  checks everything and flashes over the K1 cable. How it works: [docs/WEB-FLASHER.md](docs/WEB-FLASHER.md).
- **Your own build**: [docs/BUILDING.md](docs/BUILDING.md) has every step, from the tools to a file on the radio. In
  short, after the one-time set-up: `make ufw TOOLCHAIN=<pi32v2-llvm>/bin`.

A release tag (`v1.0.22`) makes a draft GitHub release with `firmware.bin` for a few switch sets, never a `.ufw` (that
would hold Baofeng's loader); `tools/mkufw.py` or the web flasher combines one with your own stock file.

## Working on it

Download the stock file for your radio (links above) into `firmware/`. It isn't in this repo, because it's
Baofeng's code.

```powershell
python tools/setup.py                                                      # check and unpack it into build/
python tools/uv5r_flasher.py                                               # flasher, with an emulated radio to practise on
```

Using Claude Code or another AI agent? Point it at [AGENTS.md](AGENTS.md): the rules, the context and how to
contribute.

| Folder | What's in it |
| --- | --- |
| `src/` | The radio firmware: `driver/` (chips), `radio/` (radio behaviour), `store/` (calibration, channels, settings), `app/` (keys, main loop, apps), `ui/` (screens, icons), `update/` (cable update mode), `bt/` (Bluetooth), `platform/jl_sdk/` (glue for JieLi's libraries), `bsp/` |
| `assets/` | Icons as editable pixel-art text, turned into C by `tools/mkassets.py` |
| `tools/` | Unpack, build, check and flash `.ufw` files; disassembler; `tools/lift/` turns stock code into C for reading; remote control (`radiomon.py`), Bluetooth bridge for CHIRP (`ble_serial.py`), sub-GHz helpers |
| `web/` | The web builder and flasher |
| `emu/` | Emulator: runs our image for tests, and traces what the stock code does |
| `tests/` | Tests run on the PC, and a preview of the screen (`tests/ui_preview.py`) |
| `docs/` | Everything else, listed below |
| `build/` | Generated locally; never committed (it holds stock-derived files) |

Folder rules, naming and how assets are stored: **[docs/LAYOUT.md](docs/LAYOUT.md)**.

## Docs

| Doc | Read it for |
| --- | --- |
| [ROADMAP](docs/ROADMAP.md) | What's done, what was tried on a radio, and what's next |
| [RADIO](docs/RADIO.md) | Using the firmware: keys, menus, typing text, remote control from the PC |
| [TESTING](docs/TESTING.md) | Flashing a radio safely, crashes, and getting back to stock |
| [DUMP](docs/DUMP.md) | A full backup of your radio (flash dump) before you flash anything, step by step |
| [BUILDING](docs/BUILDING.md) | Building the firmware and putting it on a radio: tools, commands, feature switches |
| [WEB-FLASHER](docs/WEB-FLASHER.md) | The web builder and flasher: use, what the site holds, tests |
| [MAKE-APPS](docs/MAKE-APPS.md) | Make your own app on the web page and install it |
| [BLUETOOTH](docs/BLUETOOTH.md) | Bluetooth: the apps, CHIRP over Bluetooth, pairing, how the BLE backend works |
| [PATCH-UPDATE](docs/PATCH-UPDATE.md) | Apps and system updates in a running radio, and where they sit in the flash |
| [BITCHAT](docs/BITCHAT.md), [TEXT](docs/TEXT.md), [FINDHUB](docs/FINDHUB.md) | Those apps |
| [LAYOUT](docs/LAYOUT.md) | Where code goes, naming, and how icons and other assets are stored |
| [MATCHING](docs/MATCHING.md) | The byte-for-byte stock rebuild |
| [RE-NOTES](docs/RE-NOTES.md) | Hardware findings: pins, chips, memory |
| [FIRMWARE](docs/FIRMWARE.md) | The `.ufw` file format |
| [UPDATE-MODE](docs/UPDATE-MODE.md) | How the radio receives new firmware |
| [EMULATOR](docs/EMULATOR.md) | The emulator |
| [LIFTER](docs/LIFTER.md) | Reading the stock code as C |
| [K5-FEATURES](docs/K5-FEATURES.md) | The features of the UV-K5 and other firmwares, and which of them we have |
| [THIRD-PARTY](docs/THIRD-PARTY.md) | Third-party code and libraries, and their licences |

## Licence

[MIT with the Commons Clause](LICENSE.md). If you share it or something made from it, credit this project and link to
the original repository. You may use, copy, change and share this, also inside a business. You may
not sell it, or sell a product or service whose value comes mostly from it. This summary is not the licence; the text
in [LICENSE.md](LICENSE.md) is.

Third-party parts keep their own licences ([docs/THIRD-PARTY.md](docs/THIRD-PARTY.md)).
