import React, { useEffect } from 'react';

const ZOHO_FORM_ID = 'sf3z9eb86187ae9048f2946a704ca835e185719cf9caabe85b4374bedb4dfb3836ca';
const ZOHO_OPTIN_SCRIPT_URL = 'https://ma.zoho.com/js/optin.min.js';
const ZOHO_OPTIN_SCRIPT_ID = 'zoho-optin-script';
const ZOHO_SUBMIT_CALLBACK_KEY =
  'runOnFormSubmit_sf3z9eb86187ae9048f2946a704ca835e185719cf9caabe85b4374bedb4dfb3836ca';

declare global {
  interface Window {
    setupSF?: (
      formId: string,
      trackCode?: string,
      previewMode?: boolean,
      theme?: string,
      immediate?: boolean,
      arg6?: string
    ) => void;
    closeSuccessPopup?: (prefix?: string) => void;
    zcSFImpressions?: (event: Event) => void;
    [key: string]: unknown;
  }
}

export const SignupForm: React.FC = () => {
  useEffect(() => {
    if (typeof window[ZOHO_SUBMIT_CALLBACK_KEY] !== 'function') {
      window[ZOHO_SUBMIT_CALLBACK_KEY] = function () {};
    }

    const callSetupSF = () => {
      if (
        typeof window.zcSFImpressions === 'function' &&
        (!document.getElementById('zcOrgIx') ||
          !document.getElementById('zcActIx') ||
          !document.getElementById('zcCustIx'))
      ) {
        const originalImpressions = window.zcSFImpressions;
        window.zcSFImpressions = function guardedZcSFImpressions(this: unknown, event: Event) {
          if (
            !document.getElementById('zcOrgIx') ||
            !document.getElementById('zcActIx') ||
            !document.getElementById('zcCustIx')
          ) {
            return;
          }
          return originalImpressions.call(this, event);
        };
      }

      if (typeof window.setupSF === 'function') {
        window.setupSF(ZOHO_FORM_ID, 'ZCFORMVIEW', false, 'light', false, 'undefined');
      }
    };

    const runWhenReady = () => {
      if (document.readyState === 'complete') {
        callSetupSF();
      } else {
        window.addEventListener('load', callSetupSF, { once: true });
      }
    };

    const existingScript = document.getElementById(ZOHO_OPTIN_SCRIPT_ID) as HTMLScriptElement | null;
    if (existingScript) {
      if (typeof window.setupSF === 'function') {
        runWhenReady();
      } else {
        existingScript.addEventListener('load', runWhenReady);
      }
      return () => {
        existingScript.removeEventListener('load', runWhenReady);
        window.removeEventListener('load', callSetupSF);
      };
    }

    const script = document.createElement('script');
    script.id = ZOHO_OPTIN_SCRIPT_ID;
    script.type = 'text/javascript';
    script.async = true;
    script.src = ZOHO_OPTIN_SCRIPT_URL;
    script.addEventListener('load', runWhenReady);
    document.body.appendChild(script);

    return () => {
      script.removeEventListener('load', runWhenReady);
      window.removeEventListener('load', callSetupSF);
    };
  }, []);

  return (
    <div
      {...({ name: 'signupFormContainer' } as Record<string, string>)}
      className="w-full max-w-[420px] mx-auto font-sans"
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
                target="_zcSignup"
                className="w-full max-w-[420px] mx-auto space-y-2.5"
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
                    type="text"
                    placeholder="Email"
                    {...({ changeitem: 'SIGNUP_FORM_FIELD' } as Record<string, string>)}
                    name="CONTACT_EMAIL"
                    id="EMBED_FORM_EMAIL_LABEL"
                    aria-label="Email"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 transition-colors"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 transition-colors"
                  />
                </div>
                <div className="w-full">
                  <input
                    type="button"
                    name="SIGNUP_SUBMIT_BUTTON"
                    id="zcWebOptin"
                    defaultValue="Join Now"
                    className="w-full px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-500 hover:from-sky-300 hover:to-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-bold text-xs shadow-md shadow-sky-500/20 transition-all cursor-pointer active:scale-95"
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
            </div>
          </div>
        </div>
        <input type="hidden" id="signupFormType" defaultValue="QuickForm_Vertical" />
        <div id="zcOptinOverLay" onContextMenu={(e) => e.preventDefault()} />
        <div id="zcOptinSuccessPopup">
          <span
            onClick={() => window.closeSuccessPopup?.()}
            id="closeSuccess"
            role="button"
            aria-label="Close signup confirmation"
          >
            &times;
          </span>
          <div id="zcOptinSuccessPanel" />
        </div>
      </div>
    </div>
  );
};
