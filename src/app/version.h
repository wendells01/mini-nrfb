/* Open-UV5R-Mini: firmware name and version, shown in MENU -> ABOUT.
 *
 * FW_VERSION is raised by hand when a build is handed out (major.minor.patch). FW_BUILD is the git commit the image
 * was built from, set by the Makefile ("-dirty" if there were uncommitted changes); "dev" when built without git. */
#ifndef APP_VERSION_H
#define APP_VERSION_H

#define FW_NAME    "OPEN UV5R MINI"
#define FW_VERSION "1.0.26"
#define HX_NUMBER  "0.6.1"                     /* the Hacked Edition (credit: PU2TQF): raise it by hand with each version handed out */
#define HX_VERSION "HACKED EDITION " HX_NUMBER   /* on the start screen */
#include "variant.h"
#define FW_TARGET  (gVariant.target)     /* the only kind of radio this build is for (AGENTS.md rule 4) */

const char *VERSION_Build(void);
const char *VERSION_Show(void);        /* what the screens show: the Hacked Edition's number (HX_NUMBER) */

const char *VERSION_Radio(void);       /* stock base shown in ABOUT */

#endif
