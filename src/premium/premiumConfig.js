/**
 * Billing configuration: the one place to edit for RevenueCat, the free trial
 * and the plans. See README "Paid access" for the store-side setup.
 *
 * Charged is a paid app: everything is unlocked during the free trial, then a
 * plan is required. With the key below in place a release build locks after the
 * trial, so the products must be active in Play Console before publishing. On a
 * platform without a key the app stays unlocked.
 */

/**
 * Public SDK keys from RevenueCat → Project settings → API keys. They are
 * publishable and safe to ship in the app.
 */
export const REVENUECAT_API_KEY = {
  android: 'goog_rCmJzwcTmEvgElPkytVIXmxSCKr',
  ios: null, // 'appl_…'
};

/**
 * RevenueCat's Test Store: pretend purchases, no Google Play needed. Only
 * development builds use it. Set to null to test real Play purchases instead.
 */
const TEST_STORE_API_KEY = 'test_gsoUzbPbmSYNgNFPcgTvuiMNAXC';

/** The RevenueCat entitlement that unlocks the app. Attach every product to it. */
export const ENTITLEMENT_ID = 'pro';

/** Store product ids. They must match Play Console and RevenueCat exactly. */
export const PRODUCT_IDS = {
  monthly: 'charged_pro_monthly',
  annual: 'charged_pro_annual',
  lifetime: 'charged_pro_lifetime',
};

/**
 * Length of the free trial. The app runs the trial itself, so no card or Google
 * Play sign-up is needed to start it. Don't add a free-trial offer in Play Console
 * too, or users would get two. Also stated in docs/index.html and docs/terms.html.
 */
export const TRIAL_DAYS = 3;
export const TRIAL_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;

/**
 * Access code for Google Play's app reviewers, who can't buy a plan or use a free
 * trial (Play Console → App content → Sign in details). Only its hash is here: the
 * code itself is in the gitignored credentials/review-code.txt. It can be entered
 * again whenever the time runs out.
 */
export const REVIEW_CODE_SHA256 = '85db1e4960937819a6aeac797b715f7a07d0283757c42b04c042d0d0e3298814';
export const REVIEW_MS = 30 * 24 * 60 * 60 * 1000;

/** Paywall order, by RevenueCat package identifier. Unknown ids go last. */
export const PACKAGE_ORDER = ['$rc_annual', '$rc_monthly', '$rc_lifetime'];

/** Preselected on the paywall. */
export const HIGHLIGHT_PACKAGE = '$rc_annual';

export const PRIVACY_URL = 'https://saadbinghaffar.github.io/battery-full-alarm/privacy.html';
export const TERMS_URL = 'https://saadbinghaffar.github.io/battery-full-alarm/terms.html';
export const MANAGE_SUBSCRIPTION_URL =
  'https://play.google.com/store/account/subscriptions?package=com.fathomstack.charged';

/** The SDK key for this platform and build type, or null. */
export function getRevenueCatKey(platformOS) {
  return (__DEV__ && TEST_STORE_API_KEY) || REVENUECAT_API_KEY[platformOS] || null;
}

/** What a plan includes, shown on the paywall. */
export const PLAN_FEATURES = [
  { icon: 'bell', jelly: 'mango', text: 'Full, low and overheat alarms' },
  { icon: 'shield', jelly: 'grape', text: 'Anti-theft siren with PIN' },
  { icon: 'expand', jelly: 'berry', text: '6 live displays, even on the lock screen' },
  { icon: 'chart', jelly: 'blueberry', text: 'Live stats, battery health and history' },
  { icon: 'note', jelly: 'lime', text: '6 alarm tones, volume and fade-in' },
  { icon: 'heart', jelly: 'mango', text: 'No ads, no ad tracking, no account' },
];
