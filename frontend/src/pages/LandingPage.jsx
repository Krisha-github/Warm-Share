import { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const IMPACT = [
  { value: 12400, suffix: '+', label: 'items shared' },
  { value: 1400, suffix: '+', label: 'people reached' },
  { value: 8, suffix: '', label: 'districts supported' },
];

const DEMO_ROLES = ['Donor', 'NGO', 'Admin'];

function CountUp({ value, suffix }) {
  const ref = useRef(null);
  const reducedMotion = useReducedMotion();
  const [count, setCount] = useState(reducedMotion ? value : 0);

  useEffect(() => {
    const node = ref.current;
    if (!node || reducedMotion) {
      setCount(value);
      return undefined;
    }

    let frame = 0;
    let startedAt;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const animate = timestamp => {
        if (!startedAt) startedAt = timestamp;
        const progress = Math.min((timestamp - startedAt) / 1400, 1);
        const eased = 1 - (1 - progress) ** 3;
        setCount(Math.round(value * eased));
        if (progress < 1) frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    }, { threshold: 0.4 });
    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, reducedMotion]);

  return <strong ref={ref}>{count.toLocaleString()}{suffix}</strong>;
}

function BlanketIllustration() {
  return (
    <svg viewBox="0 0 220 170" fill="none" aria-hidden="true">
      <path d="M37 38a13 13 0 0 1 13-13h120a13 13 0 0 1 13 13v103H37V38Z" fill="var(--indigo-100)" stroke="var(--indigo-700)" strokeWidth="3" />
      <path d="M39 61h142M39 87h142M39 113h142" stroke="var(--indigo-500)" strokeWidth="3" />
      <path d="M68 27v113M150 27v113" stroke="var(--indigo-300)" strokeWidth="2" />
      <path d="m43 145-8 12m20-12-8 12m22-12-8 12m22-12-8 12m22-12-8 12m22-12-8 12m22-12-8 12m22-12-8 12m22-12-8 12" stroke="var(--indigo-700)" strokeWidth="2" strokeLinecap="round" />
      <path d="M168 24c-7-10-19-2-12 5l12 11 12-11c7-7-5-15-12-5Z" fill="var(--butter-400)" stroke="var(--indigo-800)" strokeWidth="2" />
    </svg>
  );
}

function JacketIllustration() {
  return (
    <svg viewBox="0 0 170 190" fill="none" aria-hidden="true">
      <path d="m53 24-37 23v37h27v82h84V84h27V47l-37-23-32 17-32-17Z" fill="var(--butter-300)" stroke="var(--indigo-800)" strokeWidth="3" strokeLinejoin="round" />
      <path d="m53 24 32 37 32-37M85 61v105M43 91h28M99 91h28" stroke="var(--indigo-700)" strokeWidth="3" strokeLinecap="round" />
      <path d="M72 54h26l-13 18-13-18Z" fill="var(--ivory-50)" stroke="var(--indigo-700)" strokeWidth="2" />
      <circle cx="92" cy="88" r="2.5" fill="var(--indigo-900)" />
      <circle cx="92" cy="112" r="2.5" fill="var(--indigo-900)" />
      <circle cx="92" cy="136" r="2.5" fill="var(--indigo-900)" />
    </svg>
  );
}

function TarpIllustration() {
  return (
    <svg viewBox="0 0 190 150" fill="none" aria-hidden="true">
      <path d="m23 49 23-28h98l23 28v79H23V49Z" fill="var(--indigo-100)" stroke="var(--indigo-700)" strokeWidth="3" strokeLinejoin="round" />
      <path d="M23 49h144M46 21v107m98-107v107M95 49v79" stroke="var(--indigo-500)" strokeWidth="2.5" strokeDasharray="7 5" />
      <path d="M65 74c0-7 6-13 13-13s13 6 13 13-13 22-13 22-13-15-13-22Z" fill="var(--butter-400)" stroke="var(--indigo-800)" strokeWidth="2" />
      <circle cx="78" cy="74" r="4" fill="var(--indigo-800)" />
      <path d="M115 73c0-6 5-11 11-11s11 5 11 11-11 18-11 18-11-12-11-18Z" fill="var(--butter-300)" stroke="var(--indigo-800)" strokeWidth="2" />
      <circle cx="126" cy="73" r="3" fill="var(--indigo-800)" />
    </svg>
  );
}

function FloatingIllustrations() {
  const reducedMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 65, damping: 20 });
  const smoothY = useSpring(pointerY, { stiffness: 65, damping: 20 });
  const blanketX = useTransform(smoothX, [-1, 1], [-13, 13]);
  const blanketY = useTransform(smoothY, [-1, 1], [-9, 9]);
  const jacketX = useTransform(smoothX, [-1, 1], [16, -16]);
  const jacketY = useTransform(smoothY, [-1, 1], [12, -12]);

  const moveParallax = event => {
    if (reducedMotion || event.pointerType === 'touch') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    pointerX.set(((event.clientX - bounds.left) / bounds.width - 0.5) * 2);
    pointerY.set(((event.clientY - bounds.top) / bounds.height - 0.5) * 2);
  };

  const floatTransition = reducedMotion
    ? { duration: 0 }
    : { duration: 4.8, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' };

  return (
    <div className="ws-hero-art" onPointerMove={moveParallax} onPointerLeave={() => {
      pointerX.set(0);
      pointerY.set(0);
    }}>
      <div className="ws-hero-art__halo" aria-hidden="true" />
      <motion.div
        className="ws-illustration ws-illustration--blanket"
        style={{ x: blanketX, y: blanketY }}
        animate={reducedMotion ? undefined : { rotate: [0, 1.2, 0] }}
        transition={floatTransition}
      >
        <BlanketIllustration />
        <span>Warmth</span>
      </motion.div>
      <motion.div
        className="ws-illustration ws-illustration--jacket"
        style={{ x: jacketX, y: jacketY }}
        animate={reducedMotion ? undefined : { rotate: [0, -1.4, 0] }}
        transition={{ ...floatTransition, delay: 0.4 }}
      >
        <JacketIllustration />
        <span>Comfort</span>
      </motion.div>
      <motion.div
        className="ws-illustration ws-illustration--tarp"
        animate={reducedMotion ? undefined : { y: [0, -7, 0] }}
        transition={{ ...floatTransition, delay: 0.8 }}
      >
        <TarpIllustration />
        <span>Shelter</span>
      </motion.div>
      <span className="ws-art-spark ws-art-spark--one" aria-hidden="true">✦</span>
      <span className="ws-art-spark ws-art-spark--two" aria-hidden="true">✳</span>
    </div>
  );
}

export default function LandingPage() {
  const reducedMotion = useReducedMotion();
  const { demoEnabled } = useAuth();
  const demoAvailable = demoEnabled;
  const words = ['Warmth', 'moves', 'when', 'we', 'share.'];

  return (
    <div className="ws-landing">
      <div className="ws-landing__aura ws-landing__aura--indigo" aria-hidden="true" />
      <div className="ws-landing__aura ws-landing__aura--butter" aria-hidden="true" />
      <nav className="ws-landing-nav" aria-label="Main">
        <Link className="ws-brand" to="/">
          <span className="ws-brand__mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M5 10.5 16 5l11 5.5v13L16 29 5 23.5v-13Z" />
              <path d="M5.5 11 16 16l10.5-5M16 16v12M10 8l11 5.5" />
              <path d="M11 20c1.7-2 3.4-2 5 0 1.7-2 3.4-2 5 0" />
            </svg>
          </span>
          <span>Warm Share</span>
        </Link>
        <div className="ws-landing-nav__actions">
          <Link className="ws-landing-nav__link" to="/">Home</Link>
          <a className="ws-landing-nav__link" href="#how-it-works">How it works</a>
          <a className="ws-landing-nav__link" href="#safety">Safety</a>
          {demoAvailable && (
            <Link className="ws-button ws-button--quiet" to="/login?demo=true#demo-sessions">Try the demo</Link>
          )}
          <Link className="ws-button ws-button--quiet" to="/login">Sign in</Link>
        </div>
      </nav>

      <section className="ws-hero">
        <div className="ws-hero__copy">
          <motion.p
            className="ws-eyebrow"
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            Neighbour to neighbour
          </motion.p>
          <h1 aria-label="Warmth moves when we share">
            {words.map((word, index) => (
              <motion.span
                className={index === 0 || index === 4 ? 'ws-hero__highlight' : ''}
                key={word}
                aria-hidden="true"
                initial={reducedMotion ? false : { opacity: 0, y: 28, rotateX: -45 }}
                animate={{ opacity: 1, y: 0, rotateX: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.55, delay: reducedMotion ? 0 : index * 0.11 }}
              >
                {word}
              </motion.span>
            ))}
          </h1>
          <motion.p
            className="ws-hero__description"
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reducedMotion ? 0 : 0.6 }}
          >
            Connect the things you can give with the people who need them most.
            Every blanket, warm layer, and shelter sheet can make a real difference.
          </motion.p>
          <motion.div
            className="ws-hero__actions"
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reducedMotion ? 0 : 0.76 }}
          >
            <Link to="/login?signup=donor" className="ws-button ws-button--butter">
              Share what you can <span aria-hidden="true">→</span>
            </Link>
            {demoAvailable && (
              <Link to="/login?demo=true#demo-sessions" className="ws-button ws-button--quiet">
                Try the demo
              </Link>
            )}
            <a href="#how-it-works" className="ws-text-link">See how it works</a>
          </motion.div>
          <div className="ws-hero__assurance">
            <span className="ws-assurance-mark" aria-hidden="true">✓</span>
            <span>Every pledge is matched thoughtfully and tracked with care.</span>
          </div>
        </div>
        <FloatingIllustrations />
      </section>

      {demoAvailable && (
        <section className="ws-demo-quickstart" aria-labelledby="demo-quickstart-heading">
          <div>
            <p className="ws-eyebrow">Sample data only</p>
            <h2 id="demo-quickstart-heading">Explore a role</h2>
          </div>
          <div className="ws-demo-quickstart__buttons">
            {DEMO_ROLES.map(role => (
              <Link
                className="ws-button ws-button--butter"
                key={role}
                to={`/login?demo=true&role=${role}`}
              >
                Try the demo as {role}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="ws-impact" aria-label="Our impact">
        <p className="ws-eyebrow">Warmth in motion</p>
        <div className="ws-impact__grid">
          {IMPACT.map(item => (
            <div className="ws-impact-stat" key={item.label}>
              <CountUp value={item.value} suffix={item.suffix} />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="ws-how" id="how-it-works">
        <div className="ws-how__heading">
          <p className="ws-eyebrow">A little goes a long way</p>
          <h2>Three steps. One warmer community.</h2>
        </div>
        <div className="ws-steps">
          {[
            { number: '01', title: 'Donate', copy: 'Share blankets, warm clothes, or tarpaulin sheets.' },
            { number: '02', title: 'Smart allocation', copy: 'Local needs and available stock guide every match.' },
            { number: '03', title: 'Delivered', copy: 'Follow each item as it reaches a relief partner.' },
          ].map((step, index) => (
            <motion.article
              className="ws-step-card"
              key={step.number}
              initial={reducedMotion ? false : { opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: reducedMotion ? 0 : 0.45, delay: reducedMotion ? 0 : index * 0.12 }}
            >
              <span className="ws-step-card__number">{step.number}</span>
              <span className="ws-step-card__ornament" aria-hidden="true">
                {index === 0 ? '✦' : index === 1 ? '↗' : '✓'}
              </span>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </motion.article>
          ))}
        </div>
      </section>

      <section className="ws-safety" id="safety" aria-labelledby="safety-heading">
        <div className="ws-safety__heading">
          <p className="ws-eyebrow">Care at every step</p>
          <h2 id="safety-heading">How we keep it safe</h2>
        </div>
        <div className="ws-safety__grid">
          {[
            'Cognito sign-in keeps roles in verified tokens.',
            'The server enforces roles on every API call.',
            'API keys stay in server environment variables, never in code or the browser.',
            'Automatic secret scanning runs on every push.',
            'Input validation and rate limiting help protect every request.',
            'Donors see only their own data and NGO names, never other people’s phone numbers.',
          ].map((text, index) => (
            <motion.article
              className="ws-safety-card"
              key={text}
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: reducedMotion ? 0 : 0.4, delay: reducedMotion ? 0 : index * 0.07 }}
            >
              <span className="ws-safety-card__mark" aria-hidden="true">✓</span>
              <p>{text}</p>
            </motion.article>
          ))}
        </div>
      </section>

      <section className="ws-final-cta">
        <div>
          <p className="ws-eyebrow">Start with what you have</p>
          <h2>Let’s make warmth travel further.</h2>
        </div>
        <Link to="/login?signup=donor" className="ws-button ws-button--butter">
          Become a donor <span aria-hidden="true">→</span>
        </Link>
      </section>

      <footer className="ws-footer">
        <span>Warm Share</span>
        <span>Built on the kindness already here.</span>
      </footer>
    </div>
  );
}
