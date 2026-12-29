import { SUPPORT_EMAIL } from "@/lib/support-copy";
import { GetAppLink } from "@/components/ZippyInstall";

/** Contact block for the bottom of the home page: support and customer service email, and the ticket form. */
export function ContactFooter() {
  return (
    <div className="contact-footer" id="contact">
      <div className="contact-title">Contact us</div>
      <p className="footer-note">
        Zippy Support for mechanics &amp; customers: <a href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>
      </p>
      <p className="footer-note">
        <a className="contact-support-link" href="/support">Open a support ticket</a>
      </p>
      <p className="footer-note"><GetAppLink /></p>
    </div>
  );
}
