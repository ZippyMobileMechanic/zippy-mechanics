import { SERVICE_EMAIL, SUPPORT_EMAIL } from "@/lib/support-copy";

/** Contact block for the bottom of the home page: support tickets, customer service, and the ticket form. */
export function ContactFooter() {
  return (
    <div className="contact-footer" id="contact">
      <div className="contact-title">Contact us</div>
      <p className="footer-note">
        Support tickets: <a href={"mailto:" + SUPPORT_EMAIL}>{SUPPORT_EMAIL}</a>
      </p>
      <p className="footer-note">
        Customer service: <a href={"mailto:" + SERVICE_EMAIL}>{SERVICE_EMAIL}</a>
      </p>
      <p className="footer-note">
        <a className="contact-support-link" href="/support">Open a support ticket</a>
      </p>
    </div>
  );
}
