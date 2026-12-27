import React, { useRef, useState } from 'react';
import { CONTACT_FORM } from '../content/site';
import profile from '../content/profile';
import Icon from './Icon';

const FIELDS = [
  ['name', 'Your Name', { autoComplete: 'name', required: true }],
  ['email', 'Your Email', { type: 'email', autoComplete: 'email', required: true }],
  ['company', 'Company (Optional)', { autoComplete: 'organization' }],
  ['subject', 'Subject', { required: true }],
];
const NEEDED = { name: 'Enter your name.', email: 'Enter your email.', subject: 'Enter a subject.', message: 'Write a message.' };

function check(values) {
  const errors = {};
  Object.keys(NEEDED).forEach((k) => {
    if (!values[k].trim()) errors[k] = NEEDED[k];
  });
  if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim()))
    errors.email = 'Enter a valid email, like name@example.com.';
  return errors;
}

/** Delivers the message via EmailJS REST API (falls back to CONTACT_FORM.endpoint if set). */
async function deliver(values) {
  const serviceId = process.env.REACT_APP_EMAILJS_SERVICE_ID;
  const templateId = process.env.REACT_APP_EMAILJS_TEMPLATE_ID;
  const publicKey = process.env.REACT_APP_EMAILJS_PUBLIC_KEY;

  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 20000);
  try {
    if (serviceId && templateId && publicKey) {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: serviceId,
          template_id: templateId,
          user_id: publicKey,
          template_params: {
            from_name: values.name.trim(),
            from_email: values.email.trim(),
            company: values.company.trim() || 'Not provided',
            subject: values.subject.trim(),
            message: values.message.trim(),
            to_email: profile.email,
            reply_to: values.email.trim(),
          },
        }),
        signal: stop.signal,
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        console.error('EmailJS error:', res.status, text);
        throw new Error(text || `EmailJS answered ${res.status}`);
      }
      return;
    }

    if (!CONTACT_FORM.endpoint) {
      const error = new Error('No email service configured');
      error.unset = true;
      throw error;
    }

    const res = await fetch(CONTACT_FORM.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...CONTACT_FORM.extra, ...values }),
      signal: stop.signal,
    });
    const answer = await res.json().catch(() => ({}));
    if (!res.ok || answer.success === false || answer.ok === false) {
      throw new Error(`Form service answered ${res.status}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

const BLANK = { name: '', email: '', company: '', subject: '', message: '' };

export default function ContactForm() {
  const [values, setValues] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle'); // idle, sending, sent, failed, unset
  const [errorDetail, setErrorDetail] = useState('');
  const form = useRef(null);
  const set = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name]) setErrors(({ [name]: gone, ...rest }) => rest);
    if (state !== 'sending') setState('idle');
  };
  const submit = async (e) => {
    e.preventDefault();
    if (state === 'sending') return;
    const found = check(values);
    setErrors(found);
    const first = ['name', 'email', 'subject', 'message'].find((k) => found[k]);
    if (first) {
      form.current.elements[first].focus();
      return;
    }
    if (form.current.elements.website.value) return; // filled in only by bots
    setState('sending');
    setErrorDetail('');
    try {
      await deliver(values);
      setValues(BLANK);
      setState('sent');
    } catch (error) {
      setErrorDetail(error?.message || '');
      setState(error.unset ? 'unset' : 'failed');
    }
  };
  const field = (name) => ({
    id: `f-${name}`,
    name,
    value: values[name],
    onChange: set,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `e-${name}` : undefined,
  });
  const problem = (name) =>
    errors[name] && (
      <small id={`e-${name}`} className="field-error">
        {errors[name]}
      </small>
    );
  const direct = profile.email ? ` You can write to ${profile.email} instead.` : '';

  return (
    <form ref={form} className="glass form" onSubmit={submit} noValidate aria-label="Send a message">
      {FIELDS.map(([name, label, props]) => (
        <div className="field" key={name}>
          <label htmlFor={`f-${name}`}>{label}</label>
          <input {...props} {...field(name)} />
          {problem(name)}
        </div>
      ))}
      <div className="field full">
        <label htmlFor="f-message">Message</label>
        <textarea rows="5" required {...field('message')} />
        {problem('message')}
      </div>
      <input className="sr" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div className="full form-end">
        <button type="submit" className="btn primary send" disabled={state === 'sending'}>
          {state === 'sending' ? <i className="spin" /> : <Icon name="send" size={20} />}
          {state === 'sending' ? 'Sending' : 'Send Message'}
        </button>
        <p role="status" className={`form-note ${state}`}>
          {state === 'sent' && 'Message sent successfully!'}
          {state === 'failed' && `Could not send your message${errorDetail ? ` (${errorDetail})` : ''}. Please try again later.${direct}`}
          {state === 'unset' && `Email service is not configured yet (missing EmailJS environment variables).${direct}`}
        </p>
      </div>
    </form>
  );
}
