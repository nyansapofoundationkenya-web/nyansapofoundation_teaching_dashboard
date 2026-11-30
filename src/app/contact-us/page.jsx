"use client";

import { useRef, useState } from "react";
import { useFormik } from "formik";
import * as Yup from "yup";
import { Turnstile } from "@marsidev/react-turnstile";
import { Send, Loader2, MapPin, Phone, Mail, Clock, CheckCircle2 } from "lucide-react";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
const FORMS_ENABLED = process.env.NEXT_PUBLIC_CONTACT_FORMS_ENABLED === "true";
const VERIFICATION_LOAD_ERROR =
  "Verification could not load. Please refresh the page and try again.";

// Validation schema (mirrors the server rules in /api/contact)
const contactValidationSchema = Yup.object({
  name: Yup.string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name is too long")
    .required("Name is required"),
  email: Yup.string()
    .trim()
    .email("Invalid email address")
    .max(100, "Email is too long")
    .required("Email is required"),
  subject: Yup.string()
    .trim()
    .min(5, "Subject must be at least 5 characters")
    .max(100, "Subject is too long")
    .required("Subject is required"),
  message: Yup.string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(1000, "Message is too long (max 1000 characters)")
    .required("Message is required"),
  contactMethod: Yup.string()
    .oneOf(["email", "phone", "whatsapp"])
    .required("Please select a contact method"),
  phone: Yup.string().when("contactMethod", {
    is: (val) => val === "phone" || val === "whatsapp",
    then: (schema) =>
      schema
        .trim()
        .required("Phone number is required")
        .test("phone-format", function (value) {
          if (!value) return true;
          if (!value.startsWith("+")) {
            return this.createError({ message: "Please start with '+' (e.g. +254...)" });
          }
          if (!/^\+[1-9]\d{1,14}$/.test(value)) {
            return this.createError({ message: "Use digits only after '+', with no spaces" });
          }
          return true;
        }),
  }),
});

export default function ContactPage() {
  // Controlled by NEXT_PUBLIC_CONTACT_FORMS_ENABLED and the Turnstile site key
  const formDisabled = !FORMS_ENABLED || !TURNSTILE_SITE_KEY;

  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Spam protection
  const [website, setWebsite] = useState(""); // honeypot
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef(null);

  const formik = useFormik({
    initialValues: {
      name: "",
      email: "",
      subject: "",
      message: "",
      contactMethod: "email",
      phone: "",
    },
    validationSchema: contactValidationSchema,
    onSubmit: async (values, { resetForm }) => {
      if (formDisabled || isSubmitting) return;

      if (!turnstileToken) {
        setSubmitError("Please complete the verification.");
        return;
      }

      setIsSubmitting(true);
      setSubmitError(null);
      setSubmitSuccess(false);

      try {
        const response = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...values,
            // Don't send a phone number if the visitor chose email
            phone: values.contactMethod === "email" ? "" : values.phone.trim(),
            website,
            turnstileToken,
          }),
        });

        // The server may return a non-JSON error page
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(result.error || "Failed to send message. Please try again.");
        }

        setSubmitSuccess(true);
        resetForm();
        setWebsite("");
        setTimeout(() => setSubmitSuccess(false), 5000);
      } catch (error) {
        setSubmitError(
          error instanceof TypeError
            ? "Network error. Please check your internet connection and try again."
            : error.message
        );
      } finally {
        // Each token works only once
        turnstileRef.current?.reset();
        setTurnstileToken("");
        setIsSubmitting(false);
      }
    },
  });

  const handleInputChange = (e) => {
    formik.handleChange(e);
    if (submitError) setSubmitError(null);
    if (submitSuccess) setSubmitSuccess(false);
  };

  const submitBlocked = formDisabled || isSubmitting || !formik.isValid || !turnstileToken;

  const fieldClass = (field) =>
    `w-full p-3 rounded-xl border ${
      formik.touched[field] && formik.errors[field]
        ? "border-red-400 bg-red-500/10"
        : "border-gray-500 bg-background-lighter"
    } text-foreground placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-3 focus:border-transparent disabled:opacity-50`;

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6">
      {/* Header */}
      <div className="text-center mb-8 md:mb-12">
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
          Get in Touch
        </h1>
        <p className="text-gray-400 max-w-2xl mx-auto">
          Have questions or need assistance? We&apos;re here to help. Fill out the form below
          or use our contact information to reach out to us.
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Left Column: Contact Information */}
        <div className="lg:w-2/5">
          <div className="bg-background-light rounded-3xl shadow-lg border border-gray-600 p-6 h-full">
            <h2 className="text-xl font-semibold text-foreground mb-6">Contact Information</h2>

            <div className="space-y-6">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-primary-3/10 rounded-xl">
                  <MapPin className="text-primary-3" size={24} />
                </div>
                <div>
                  <h3 className="font-medium text-foreground mb-1">Our Location</h3>
                  <p className="text-gray-400">114-90200 Mutomo<br />Kitui, Kenya</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-3 bg-primary-3/10 rounded-xl">
                  <Phone className="text-primary-3" size={24} />
                </div>
                <div>
                  <h3 className="font-medium text-foreground mb-1">Phone Number</h3>
                  <p className="text-gray-400">+254796165792</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-3 bg-primary-3/10 rounded-xl">
                  <Mail className="text-primary-3" size={24} />
                </div>
                <div>
                  <h3 className="font-medium text-foreground mb-1">Email Address</h3>
                  <p className="text-gray-400">sieva@nyansapoai.app<br />info@nyansapoai.app</p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="p-3 bg-primary-3/10 rounded-xl">
                  <Clock className="text-primary-3" size={24} />
                </div>
                <div>
                  <h3 className="font-medium text-foreground mb-1">Business Hours</h3>
                  <p className="text-gray-400">
                    Mon - Fri: 9-5pm<br />
                    Sat: Closed<br />
                    Sun: Closed
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-gray-700">
              <h3 className="font-medium text-foreground mb-3">Emergency Support</h3>
              <p className="text-gray-400 text-sm">
                For critical issues requiring immediate attention, please call our
                24/7 emergency line: <span className="text-primary-3 font-semibold">+254796165792</span>
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Contact Form */}
        <div className="lg:w-3/5">
          <div className="bg-background-light rounded-3xl shadow-lg border border-gray-600 p-6">
            <h2 className="text-xl font-semibold text-foreground mb-6">Send us a Message</h2>

            {formDisabled && (
              <div className="mb-6 p-4 bg-yellow-500/20 text-yellow-300 rounded-xl border border-yellow-500/30 text-center">
                The contact form is temporarily disabled. Please use the contact
                information provided on this page to reach us.
              </div>
            )}

            {submitSuccess && (
              <div role="status" className="mb-6 p-4 bg-green-500/20 text-green-400 rounded-xl border border-green-500/30 flex items-center gap-3">
                <CheckCircle2 size={20} />
                <div>
                  <p className="font-medium">Message sent successfully!</p>
                  <p className="text-sm">We&apos;ll get back to you within 24 hours.</p>
                </div>
              </div>
            )}

            {submitError && (
              <div role="alert" className="mb-6 p-4 bg-red-500/20 text-red-400 rounded-xl border border-red-500/30 text-center">
                {submitError}
              </div>
            )}

            <form onSubmit={formik.handleSubmit} noValidate>
              {/* Honeypot: hidden from people, bots tend to fill it */}
              <div style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
                <label htmlFor="website">Leave this field empty</label>
                <input
                  id="website"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <fieldset disabled={formDisabled || isSubmitting}>
                {/* Name & Email Row */}
                <div className="grid md:grid-cols-2 gap-6 mb-6">
                  <div>
                    <label htmlFor="name" className="block mb-2 font-medium text-foreground">
                      Full Name *
                    </label>
                    <input
                      id="name"
                      type="text"
                      name="name"
                      maxLength={50}
                      autoComplete="name"
                      value={formik.values.name}
                      onChange={handleInputChange}
                      onBlur={formik.handleBlur}
                      placeholder="Your name"
                      className={fieldClass("name")}
                    />
                    {formik.touched.name && formik.errors.name && (
                      <p className="text-red-400 text-sm mt-1">{formik.errors.name}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="email" className="block mb-2 font-medium text-foreground">
                      Email Address *
                    </label>
                    <input
                      id="email"
                      type="email"
                      name="email"
                      maxLength={100}
                      autoComplete="email"
                      value={formik.values.email}
                      onChange={handleInputChange}
                      onBlur={formik.handleBlur}
                      placeholder="your.email@example.com"
                      className={fieldClass("email")}
                    />
                    {formik.touched.email && formik.errors.email && (
                      <p className="text-red-400 text-sm mt-1">{formik.errors.email}</p>
                    )}
                  </div>
                </div>

                {/* Subject */}
                <div className="mb-6">
                  <label htmlFor="subject" className="block mb-2 font-medium text-foreground">
                    Subject *
                  </label>
                  <input
                    id="subject"
                    type="text"
                    name="subject"
                    maxLength={100}
                    value={formik.values.subject}
                    onChange={handleInputChange}
                    onBlur={formik.handleBlur}
                    placeholder="How can we help you?"
                    className={fieldClass("subject")}
                  />
                  {formik.touched.subject && formik.errors.subject && (
                    <p className="text-red-400 text-sm mt-1">{formik.errors.subject}</p>
                  )}
                </div>

                {/* Preferred Contact Method */}
                <div className="mb-6">
                  <p className="block mb-3 font-medium text-foreground">
                    Preferred Contact Method
                  </p>
                  <div className="flex flex-wrap gap-4">
                    {["email", "phone", "whatsapp"].map((method) => (
                      <label key={method} className="flex items-center font-medium">
                        <input
                          type="radio"
                          name="contactMethod"
                          value={method}
                          checked={formik.values.contactMethod === method}
                          onChange={handleInputChange}
                          className="mr-2 text-primary-3 focus:ring-primary-3"
                        />
                        {method === "whatsapp" ? "WhatsApp" : method.charAt(0).toUpperCase() + method.slice(1)}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Phone Number (conditionally shown) */}
                {(formik.values.contactMethod === "phone" || formik.values.contactMethod === "whatsapp") && (
                  <div className="mb-6">
                    <label htmlFor="phone" className="block mb-2 font-medium text-foreground">
                      Phone Number *
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      name="phone"
                      maxLength={16}
                      autoComplete="tel"
                      value={formik.values.phone}
                      onChange={handleInputChange}
                      onBlur={formik.handleBlur}
                      placeholder="e.g. +254712345678"
                      className={fieldClass("phone")}
                    />
                    {formik.touched.phone && formik.errors.phone && (
                      <p className="text-red-400 text-sm mt-1">{formik.errors.phone}</p>
                    )}
                  </div>
                )}

                {/* Message */}
                <div className="mb-6">
                  <label htmlFor="message" className="block mb-2 font-medium text-foreground">
                    Message *
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    maxLength={1000}
                    value={formik.values.message}
                    onChange={handleInputChange}
                    onBlur={formik.handleBlur}
                    placeholder="Please describe your inquiry in detail..."
                    rows={6}
                    className={`${fieldClass("message")} resize-none`}
                  />
                  {formik.touched.message && formik.errors.message && (
                    <p className="text-red-400 text-sm mt-1">{formik.errors.message}</p>
                  )}
                  <div className="text-right mt-1 text-sm text-gray-400">
                    {formik.values.message.length}/1000 characters
                  </div>
                </div>
              </fieldset>

              {/* Human verification */}
              {!formDisabled && (
                <div className="mb-6 flex justify-center">
                  <Turnstile
                    ref={turnstileRef}
                    siteKey={TURNSTILE_SITE_KEY}
                    options={{ theme: "dark" }}
                    onSuccess={(token) => {
                      setTurnstileToken(token);
                      // Clear only verification errors, so server errors stay visible
                      setSubmitError((current) =>
                        current === VERIFICATION_LOAD_ERROR ? null : current
                      );
                    }}
                    onExpire={() => setTurnstileToken("")}
                    onError={() => {
                      setTurnstileToken("");
                      setSubmitError(VERIFICATION_LOAD_ERROR);
                    }}
                  />
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitBlocked}
                className={`w-full py-3 rounded-xl font-semibold flex items-center justify-center transition-all ${
                  submitBlocked
                    ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                    : "bg-primary-3 text-primary-1 hover:bg-yellow-400 shadow-md hover:shadow-lg"
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending Message...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Send Message
                  </>
                )}
              </button>

              {/* Privacy Note */}
              <p className="text-center text-gray-400 text-sm mt-4">
                By submitting this form, you agree to our{" "}
                <a href="/privacy" className="text-primary-3 hover:underline">
                  Privacy Policy
                </a>
                . We promise not to spam you.
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}