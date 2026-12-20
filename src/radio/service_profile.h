/* Additional restrictions only. Units: 10 Hz, inclusive. Empty authorization
 * is represented by RX_ONLY. Never bypass the regional or PA checks. */
#ifndef SERVICE_PROFILE_H
#define SERVICE_PROFILE_H
#define PROFILE_REGIONAL 0
#define PROFILE_RX_ONLY 1
#define PROFILE_SERVICE 2
#ifndef SERVICE_PROFILE
#define SERVICE_PROFILE PROFILE_REGIONAL
#endif
#if SERVICE_PROFILE == PROFILE_SERVICE
/* Replace these zero placeholders with authorized ranges before building. */
static const Range_t authorized[] = { { 0, 0 } };
#endif
static bool profile_allows(uint32_t f)
{
#if SERVICE_PROFILE == PROFILE_SERVICE
	bool match = false;
	for (unsigned i = 0; i < sizeof authorized / sizeof authorized[0]; i++) {
		Range_t r = authorized[i];
		if (!r.lo || r.hi < r.lo || (i && r.lo <= authorized[i - 1].hi))
			return false;
		if (f >= r.lo && f <= r.hi)
			match = true;
	}
	return match;
#else
	(void)f;
	return SERVICE_PROFILE == PROFILE_REGIONAL;
#endif
}
#endif
