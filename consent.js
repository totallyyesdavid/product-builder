// Passes the choice made in Google's consent message on to Microsoft Clarity.
// Google's own tags get it directly from the message.
window.googlefc = window.googlefc || {};
googlefc.callbackQueue = googlefc.callbackQueue || [];
googlefc.callbackQueue.push({
  CONSENT_MODE_DATA_READY() {
    const values = googlefc.getGoogleConsentModeValues();
    const { GRANTED, DENIED } = googlefc.ConsentModePurposeStatusEnum;
    const ads = values.adStoragePurposeConsentStatus;
    const analytics = values.analyticsStoragePurposeConsentStatus;
    // Outside the regions that need consent there is no choice to pass on.
    if (![ads, analytics].some((status) => status === GRANTED || status === DENIED)) return;
    const state = (status) => (status === GRANTED ? "granted" : "denied");
    window.clarity("consentv2", { ad_Storage: state(ads), analytics_Storage: state(analytics) });
  },
});
