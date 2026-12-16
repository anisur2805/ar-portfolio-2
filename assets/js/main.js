document.addEventListener('DOMContentLoaded', () => {
	// Sticky Header
	const header = document.querySelector('.site-header');
	window.addEventListener('scroll', () => {
		if (window.scrollY > 50) {
			header.classList.add('scrolled');
		} else {
			header.classList.remove('scrolled');
		}
	});

	// Outbound click tracking — which actions actually get used.
	const trackable = (link) => {
		if (link.classList.contains('btn-resume')) {
			return 'Resume Download';
		}
		if (link.closest('.header-cta') || link.closest('.contact-channels')) {
			return 'Book a Call';
		}
		if (link.classList.contains('case-study-link')) {
			return 'Case Study Click';
		}
		if (link.classList.contains('repo-chip')) {
			return 'Repository Click';
		}
		return null;
	};

	document.addEventListener('click', (event) => {
		if (!window.umami || typeof window.umami.track !== 'function') {
			return;
		}

		const link = event.target.closest('a[href]');

		if (!link) {
			return;
		}

		const href = link.getAttribute('href') || '';

		// Only real outbound navigation is interesting.
		if (!/^https?:\/\//.test(href) || href.indexOf(window.location.host) !== -1) {
			return;
		}

		const label = trackable(link);

		if (label) {
			window.umami.track(label, { url: href });
		}
	});

	// Scroll depth and dwell time. The tracker only records pageviews on its
	// own, so these are sent as explicit events. The guard sits inside each
	// call because the Umami script is deferred and can arrive later.
	const track = (name, props) => {
		if (window.umami && typeof window.umami.track === 'function') {
			window.umami.track(name, props);
		}
	};

	const setupScrollTracking = () => {
		const marks = [25, 50, 75, 100];
		const seen = [];
		const startedAt = Date.now();

		const currentDepth = () => {
			const doc = document.documentElement;
			const scrollable = doc.scrollHeight - window.innerHeight;

			if (scrollable <= 0) {
				return 100;
			}

			return Math.min(100, Math.round((window.scrollY / scrollable) * 100));
		};

		let queued = false;

		const measure = () => {
			queued = false;
			const depth = currentDepth();

			marks.forEach((mark) => {
				if (depth >= mark && seen.indexOf(mark) === -1) {
					seen.push(mark);
					track('Scroll Depth', { percent: mark });
				}
			});
		};

		window.addEventListener('scroll', () => {
			if (queued) {
				return;
			}

			queued = true;
			window.requestAnimationFrame(measure);
		}, { passive: true });

		measure();

		// How far they got and how long they stayed, sent on the way out.
		let reported = false;

		const reportLeave = () => {
			if (reported) {
				return;
			}

			reported = true;

			track('Page Leave', {
				seconds: Math.round((Date.now() - startedAt) / 1000),
				depth: seen.length ? seen[seen.length - 1] : 0,
			});
		};

		window.addEventListener('pagehide', reportLeave);
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'hidden') {
				reportLeave();
			}
		});
	};

	setupScrollTracking();

	// Colour theme toggle
	const themeToggle = document.querySelector('.theme-toggle');
	const themeRoot = document.documentElement;

	if (themeToggle) {
		themeToggle.addEventListener('click', () => {
			const next = themeRoot.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
			themeRoot.setAttribute('data-theme', next);

			try {
				window.localStorage.setItem('anisur-theme', next);
			} catch (e) {
				// Private browsing can block storage; the theme still switches.
			}
		});
	}

	// Mobile navigation toggle
	const navToggle = document.querySelector('.nav-toggle');
	const primaryNav = document.getElementById('site-navigation');

	if (navToggle && primaryNav) {
		const setNavOpen = (open) => {
			navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
			navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
			primaryNav.classList.toggle('is-open', open);
		};

		navToggle.addEventListener('click', () => {
			setNavOpen(navToggle.getAttribute('aria-expanded') !== 'true');
		});

		// Close the panel after tapping a link.
		primaryNav.querySelectorAll('a').forEach((link) => {
			link.addEventListener('click', () => setNavOpen(false));
		});

		document.addEventListener('keydown', (event) => {
			if (event.key === 'Escape') {
				setNavOpen(false);
			}
		});

		// Reset when growing back to the desktop layout.
		window.addEventListener('resize', () => {
			if (window.innerWidth > 900) {
				setNavOpen(false);
			}
		});
	}

	// Reveal Animations on Scroll.
	// The hero is deliberately excluded: above-the-fold content must never be
	// hidden behind JS, or the first screen flashes empty before it fades in.
	const revealElements = document.querySelectorAll('.section:not(.hero-section), .card, .expertise-card, .case-study-card');
	const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	// CSS for revealed state (defined before any element is hidden, so a later
	// failure can never leave content stuck at opacity 0).
	const style = document.createElement('style');
	style.textContent = `
		.revealed {
			opacity: 1 !important;
			transform: translateY(0) !important;
		}
	`;
	document.head.appendChild(style);

	if (!prefersReducedMotion && 'IntersectionObserver' in window) {
		const revealObserver = new IntersectionObserver((entries) => {
			entries.forEach(entry => {
				if (entry.isIntersecting) {
					entry.target.classList.add('revealed');
					revealObserver.unobserve(entry.target);
				}
			});
		}, { threshold: 0.1 });

		revealElements.forEach(el => {
			el.style.opacity = '0';
			el.style.transform = 'translateY(20px)';
			el.style.transition = 'opacity .7s cubic-bezier(.22,.61,.36,1), transform .7s cubic-bezier(.22,.61,.36,1)';

			// Stagger siblings so a row of cards arrives as a ripple, not a wall.
			const siblings = el.parentElement ? Array.from(el.parentElement.children) : [];
			const position = siblings.indexOf(el);

			if (position > 0) {
				el.style.transitionDelay = Math.min(position, 6) * 70 + 'ms';
			}

			revealObserver.observe(el);
		});

		// Fail-safe: if anything goes wrong, never leave content hidden.
		window.setTimeout(() => {
			revealElements.forEach(el => el.classList.add('revealed'));
		}, 3000);
	}

	// Smooth Scroll for Navigation
	document.querySelectorAll('a[href^="#"]').forEach(anchor => {
		anchor.addEventListener('click', function (e) {
			const href = this.getAttribute('href');
			if (href === '#') return;
			
			e.preventDefault();
			const target = document.querySelector(href);
			if (target) {
				const headerHeight = header.offsetHeight;
				window.scrollTo({
					top: target.offsetTop - headerHeight,
					behavior: 'smooth'
				});
			}
		});
	});
});
