import React, { useEffect, useRef, useState } from 'react';

const ZOHO_FORM_ID = 'sf3z9eb86187ae9048f2946a704ca835e185719cf9caabe85b4374bedb4dfb3836ca';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SignupForm: React.FC = () => {
  const emailInputRef = useRef<HTMLInputElement>(null);
  const hasPendingSubmitRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const submitTimeoutRef = useRef<number | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successVisible, setSuccessVisible] = useState(false);

  useEffect(() => {
    return () => {
      if (submitTimeoutRef.current !== null) {
        clearTimeout(submitTimeoutRef.current);
      }
    };
  }, []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (isSubmittingRef.current) {
      event.preventDefault();
      return;
    }

    const emailValue = (emailInputRef.current?.value ?? '').trim();
    if (!emailValue || !EMAIL_PATTERN.test(emailValue)) {
      event.preventDefault();
      setErrorMessage('Please enter a valid email.');
      setSuccessVisible(false);
      return;
    }

    setErrorMessage(null);
    setSuccessVisible(false);
    hasPendingSubmitRef.current = true;
    isSubmittingRef.current = true;
    submitTimeoutRef.current = window.setTimeout(() => {
      setIsSubmitting(true);
    }, 0);
  };

  const handleIframeLoad = () => {
    if (!hasPendingSubmitRef.current) {
      return;
    }

    hasPendingSubmitRef.current = false;
    isSubmittingRef.current = false;
    if (submitTimeoutRef.current !== null) {
      clearTimeout(submitTimeoutRef.current);
      submitTimeoutRef.current = null;
    }
    setIsSubmitting(false);
    if (emailInputRef.current) {
      emailInputRef.current.value = '';
    }
    setSuccessVisible(true);
  };

  return (
    <div
      {...({ name: 'signupFormContainer' } as Record<string, string>)}
      className="w-full max-w-none sm:max-w-[420px] mx-auto font-sans"
    >
      <input type="hidden" id="signupTmplName" defaultValue="quick_form_23" />
      <input type="hidden" defaultValue="0" id="recapThemeOptin" />
      <input type="hidden" id="orgNameFull" defaultValue="Aura 432Hz" />
      <div id={ZOHO_FORM_ID} data-type="signupform">
        <div id="customForm">
          <div {...({ name: 'SIGNUP_BODY' } as Record<string, string>)}>
            <div>
              <div style={{ position: 'relative' }}>
                <div
                  id="Zc_SignupSuccess"
                  style={{ display: 'none' }}
                  className="mb-3 rounded-2xl bg-slate-900 border border-slate-700 px-4 py-3 text-xs sm:text-sm text-slate-100"
                >
                  <span id="signupSuccessMsg" className="text-sky-400 font-medium">
                    Thank you for Signing Up
                  </span>
                </div>
              </div>
              <form
                method="POST"
                id="zcampaignOptinForm"
                action="https://zgnp-zngp.maillist-manage.com/weboptin.zc"
                target="zc_hidden_target"
                noValidate
                onSubmit={handleSubmit}
                className="w-full max-w-none sm:max-w-[420px] mx-auto space-y-2.5"
              >
                <div
                  id="errorMsgDiv"
                  style={{ display: 'none' }}
                  className="text-xs text-red-300 text-center"
                >
                  Please correct the marked field(s) below.
                </div>
                <div className="w-full">
                  <input
                    ref={emailInputRef}
                    type="text"
                    placeholder="Email"
                    {...({ changeitem: 'SIGNUP_FORM_FIELD' } as Record<string, string>)}
                    name="CONTACT_EMAIL"
                    id="EMBED_FORM_EMAIL_LABEL"
                    aria-label="Email"
                    onChange={() => {
                      if (errorMessage) {
                        setErrorMessage(null);
                      }
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 transition-colors appearance-none"
                  />
                </div>
                <div className="w-full">
                  <input
                    type="text"
                    placeholder="Name"
                    {...({ changeitem: 'SIGNUP_FORM_FIELD' } as Record<string, string>)}
                    name="LASTNAME"
                    id="EMBED_FORM_NAME_LABEL"
                    aria-label="Name"
                    className="w-full min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 rounded-xl bg-slate-950 border border-slate-700 text-base sm:text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 transition-colors appearance-none"
                  />
                </div>
                <div className="w-full">
                  <input
                    type="submit"
                    name="SIGNUP_SUBMIT_BUTTON"
                    id="zcWebOptin"
                    disabled={isSubmitting}
                    value={isSubmitting ? 'Sending...' : 'Join Now'}
                    className="w-full min-h-[44px] sm:min-h-0 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:from-sky-300 hover:to-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-bold text-sm sm:text-xs shadow-md shadow-sky-500/20 transition-all cursor-pointer active:scale-95 appearance-none"
                  />
                </div>
                <input type="hidden" id="fieldBorder" defaultValue="" />
                <input type="hidden" id="submitType" name="submitType" defaultValue="optinCustomView" />
                <input type="hidden" id="emailReportId" name="emailReportId" defaultValue="" />
                <input type="hidden" id="formType" name="formType" defaultValue="QuickForm" />
                <input type="hidden" name="zx" id="cmpZuid" defaultValue="1383316b6" />
                <input type="hidden" name="zcvers" defaultValue="3.0" />
                <input type="hidden" name="oldListIds" id="allCheckedListIds" defaultValue="" />
                <input type="hidden" id="mode" name="mode" defaultValue="OptinCreateView" />
                <input type="hidden" id="zcld" name="zcld" defaultValue="1182f809eb83fd083" />
                <input type="hidden" id="zctd" name="zctd" defaultValue="" />
                <input type="hidden" id="document_domain" defaultValue="" />
                <input type="hidden" id="zc_Url" defaultValue="zgnp-zngp.maillist-manage.com" />
                <input type="hidden" id="new_optin_response_in" defaultValue="0" />
                <input type="hidden" id="duplicate_optin_response_in" defaultValue="0" />
                <input type="hidden" name="zc_trackCode" id="zc_trackCode" defaultValue="ZCFORMVIEW" />
                <input
                  type="hidden"
                  id="zc_formIx"
                  name="zc_formIx"
                  defaultValue="3z9eb86187ae9048f2946a704ca835e185719cf9caabe85b4374bedb4dfb3836ca"
                />
                <input type="hidden" id="viewFrom" defaultValue="URL_ACTION" />
                <span style={{ display: 'none' }} id="dt_CONTACT_EMAIL">
                  1,true,6,Contact Email,2
                </span>
                <span style={{ display: 'none' }} id="dt_FIRSTNAME">
                  1,false,1,First Name,2
                </span>
                <span style={{ display: 'none' }} id="dt_LASTNAME">
                  1,false,1,Last Name,2
                </span>
              </form>
              <iframe
                name="zc_hidden_target"
                title="Newsletter signup submission target"
                style={{ display: 'none' }}
                aria-hidden="true"
                tabIndex={-1}
                onLoad={handleIframeLoad}
              />
              {errorMessage && (
                <p role="alert" className="mt-2.5 text-xs text-red-400 text-center">
                  {errorMessage}
                </p>
              )}
              {successVisible && (
                <p
                  aria-live="polite"
                  className="mt-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 px-3.5 py-2.5 text-xs text-emerald-300 leading-relaxed text-center"
                >
                  Thank you for joining Aura 432Hz. Please check your inbox and confirm your subscription to complete signup. We promise to send only calm, meaningful updates and never spam.
                </p>
              )}
            </div>
          </div>
        </div>
        <input type="hidden" id="signupFormType" defaultValue="QuickForm_Vertical" />
      </div>
    </div>
  );
};
