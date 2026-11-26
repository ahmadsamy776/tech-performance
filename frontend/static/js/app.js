/* ==========================================================================
       BILINGUAL DICTIONARY & INTERACTIVE STATE
       ========================================================================== */
    const state = {
      lang: 'en',          // 'en' | 'ar'
      mode: 'login',       // 'login' | 'register'
      sector: 'restaurant',// 'restaurant' | 'pharmacy' | 'gaming'
      passwordVisible: false,
      passwordFocused: false,
      account: null        // { email } — set after Create Account, used by onboarding
    };

    const i18n = {
      en: {
        toggleBtn: 'عربي',
        tabLogin: 'Sign In',
        tabRegister: 'Create Account',
        subLogin: 'Welcome back! Access your AI support hub.',
        subRegister: 'Create your account & launch your AI bot in 2 mins.',
        emailPlaceholder: 'Email Address',
        passwordPlaceholder: 'Password',
        rememberMe: 'Remember me',
        forgotPass: 'Forgot password?',
        submitLogin: 'Sign In',
        submitRegister: 'Create Account',
        footerNote: 'AI Customer Support Hub • Built for Egyptian Businesses',
        orderBadge: 'Order logged automatically',
        customerTitle: 'Live Customer',
        customerSub: 'Asking via Web Widget',
        instantReply: '⚡ Instant reply',
        forgotToast: 'Password reset link sent if email exists.',
        emptyError: 'Please enter both email and password.',
        successLogin: 'Authenticated! Redirecting to Merchant Dashboard...',
        successRegister: 'Account created! Launching Onboarding Wizard...',
        sectors: {
          restaurant: {
            user: 'Do you deliver to Madinaty? 🍔',
            bot: 'Welcome! Yes, we deliver to Madinaty in ~45 mins. Want to see the menu? 👋'
          },
          pharmacy: {
            user: 'Do you have Panadol Extra? 💊',
            bot: 'Currently out of stock, but Adol 500mg is available for 25 EGP. Reserve it? ✅'
          },
          gaming: {
            user: 'PSN $20 card available? 🎮',
            bot: 'Yes! Instant digital code via InstaPay or Vodafone Cash. Ready to order? ⚡'
          }
        }
      },
      ar: {
        toggleBtn: 'English',
        tabLogin: 'تسجيل الدخول',
        tabRegister: 'حساب جديد',
        subLogin: 'أهلاً بيك! ادخل على لوحة تحكم الشات بوت الذكي.',
        subRegister: 'افتح حسابك وابنِ شات بوت مخصص لشغلك في دقيقتين.',
        emailPlaceholder: 'البريد الإلكتروني',
        passwordPlaceholder: 'كلمة المرور',
        rememberMe: 'تذكرني',
        forgotPass: 'نسيت كلمة المرور؟',
        submitLogin: 'تسجيل الدخول',
        submitRegister: 'إنشاء الحساب',
        footerNote: 'منصة ذكية لخدمة العملاء • مصممة للبيزنس في مصر',
        orderBadge: 'تم تسجيل الأوردر تلقائياً',
        customerTitle: 'عميل أونلاين',
        customerSub: 'بيسأل من ويدجت الموقع',
        instantReply: '⚡ يرد في الحال',
        forgotToast: 'تم إرسال رابط استعادة كلمة المرور لبريدك.',
        emptyError: 'من فضلك اكتب البريد الإلكتروني وكلمة المرور.',
        successLogin: 'تم الدخول بنجاح! جاري التوجيه للوحة التاجر...',
        successRegister: 'تم إنشاء الحساب! جاري فتح معالج إعداد النشاط...',
        sectors: {
          restaurant: {
            user: 'عندكم دليفري لمدينتي؟ 🍔',
            bot: 'أهلاً بيك! أيوه بنوصل لمدينتي والطلب بياخد حوالي 45 دقيقة. تحب تشوف المنيو؟ 👋'
          },
          pharmacy: {
            user: 'عندكم بنادول إكسترا؟ 💊',
            bot: 'ناقص حالياً، بس البديل المتاح هو أدول 500 ملغ بـ 25 جنيه. تحب أحجزهولك؟ ✅'
          },
          gaming: {
            user: 'متوفر كارت PSN 20 دولار؟ 🎮',
            bot: 'أيوه متاح كود فوري والدفع بإنستاباي أو فودافون كاش. تحب نأكد الأوردر؟ ⚡'
          }
        }
      }
    };

    /* ==========================================================================
       DOM REFERENCES
       ========================================================================== */
    const htmlEl = document.documentElement;
    const langToggleBtn = document.getElementById('langToggleBtn');
    const langToggleLabel = document.getElementById('langToggleLabel');

    const authTabs = document.getElementById('authTabs');
    const tabLogin = document.getElementById('tabLogin');
    const tabRegister = document.getElementById('tabRegister');
    const formSubtitle = document.getElementById('formSubtitle');

    const emailInput = document.getElementById('emailInput');
    const passwordInput = document.getElementById('passwordInput');
    const togglePasswordBtn = document.getElementById('togglePasswordBtn');
    const eyeIcon = document.getElementById('eyeIcon');
    const rememberLabel = document.getElementById('rememberLabel');
    const forgotBtn = document.getElementById('forgotBtn');
    const submitBtnText = document.getElementById('submitBtnText');
    const feedbackBanner = document.getElementById('feedbackBanner');
    const footerNote = document.getElementById('footerNote');
    const authPage = document.getElementById('authPage');
    const onboardingPage = document.getElementById('onboardingPage');

    const orderBadgeText = document.getElementById('orderBadgeText');
    const customerTitle = document.getElementById('customerTitle');
    const customerSub = document.getElementById('customerSub');
    const instantReplyTag = document.getElementById('instantReplyTag');
    const chatUserMsg = document.getElementById('chatUserMsg');
    const chatBotMsg = document.getElementById('chatBotMsg');

    const robotWrapper = document.getElementById('robotWrapper');
    const pupilLeft = document.getElementById('pupilLeft');
    const pupilRight = document.getElementById('pupilRight');
    const sectorChips = document.querySelectorAll('.sector-chip');

    /* ==========================================================================
       RENDER / UI UPDATE FUNCTION
       ========================================================================== */
    function renderUI() {
      const t = i18n[state.lang];

      // Update HTML direction & lang
      htmlEl.lang = state.lang;
      htmlEl.dir = state.lang === 'ar' ? 'rtl' : 'ltr';

      // Update Form Texts
      langToggleLabel.textContent = t.toggleBtn;
      tabLogin.textContent = t.tabLogin;
      tabRegister.textContent = t.tabRegister;
      formSubtitle.textContent = state.mode === 'login' ? t.subLogin : t.subRegister;
      emailInput.placeholder = t.emailPlaceholder;
      passwordInput.placeholder = t.passwordPlaceholder;
      rememberLabel.textContent = t.rememberMe;
      forgotBtn.textContent = t.forgotPass;
      submitBtnText.textContent = state.mode === 'login' ? t.submitLogin : t.submitRegister;
      // Create Account = email + password only (no remember-me / forgot-password row)
      document.getElementById('loginMetaRow').hidden = state.mode === 'register';
      passwordInput.autocomplete = state.mode === 'register' ? 'new-password' : 'current-password';
      footerNote.textContent = t.footerNote;

      // Update Showcase Texts
      orderBadgeText.textContent = t.orderBadge;
      customerTitle.textContent = t.customerTitle;
      customerSub.textContent = t.customerSub;
      instantReplyTag.textContent = t.instantReply;

      // Update Live Chat Messages
      const sectorData = t.sectors[state.sector];
      chatUserMsg.textContent = sectorData.user;
      chatBotMsg.textContent = sectorData.bot;
    }

    function showAuthPage() {
      onboardingPage.hidden = true;
      authPage.hidden = false;
      feedbackBanner.classList.remove('visible');
      renderUI();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    /* ==========================================================================
       ROBOT INTERACTIONS (Eye Tracking, Privacy Hands, Wave)
       ========================================================================== */
    function triggerRobotWave() {
      robotWrapper.classList.remove('wave-action');
      void robotWrapper.offsetWidth; // Force reflow
      robotWrapper.classList.add('wave-action');
    }

    function updateRobotPrivacyState() {
      robotWrapper.classList.remove('privacy-cover', 'privacy-peek');
      if (state.passwordFocused) {
        if (state.passwordVisible) {
          robotWrapper.classList.add('privacy-peek');
        } else {
          robotWrapper.classList.add('privacy-cover');
        }
      }
    }

    // Subtle cursor eye-tracking across screen
    document.addEventListener('mousemove', (e) => {
      if (state.passwordFocused && !state.passwordVisible) return;

      const rect = robotWrapper.getBoundingClientRect();
      const robotCenterX = rect.left + rect.width / 2;
      const robotCenterY = rect.top + rect.height * 0.4;

      const deltaX = (e.clientX - robotCenterX) / window.innerWidth;
      const deltaY = (e.clientY - robotCenterY) / window.innerHeight;

      const moveX = Math.max(-4.5, Math.min(4.5, deltaX * 14));
      const moveY = Math.max(-3.5, Math.min(3.5, deltaY * 12));

      pupilLeft.style.transform = `translate(${moveX}px, ${moveY}px)`;
      pupilRight.style.transform = `translate(${moveX}px, ${moveY}px)`;
    });

    /* ==========================================================================
       EVENT LISTENERS
       ========================================================================== */
    // 1. Language Switcher (English <-> Arabic)
    langToggleBtn.addEventListener('click', () => {
      state.lang = state.lang === 'en' ? 'ar' : 'en';
      feedbackBanner.classList.remove('visible');
      renderUI();
      if (!onboardingPage.hidden) Onboarding.render();
      triggerRobotWave();
    });

    // 2. Auth Mode Tabs (Sign In <-> Create Account)
    [tabLogin, tabRegister].forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.target;
        if (state.mode === target) return;

        state.mode = target;
        authTabs.dataset.mode = target;
        tabLogin.classList.toggle('active', target === 'login');
        tabRegister.classList.toggle('active', target === 'register');
        tabLogin.setAttribute('aria-selected', target === 'login');
        tabRegister.setAttribute('aria-selected', target === 'register');
        feedbackBanner.classList.remove('visible');
        renderUI();
      });
    });

    // 3. Password Focus & Visibility Toggle (Triggers Robot Hands)
    passwordInput.addEventListener('focus', () => {
      state.passwordFocused = true;
      updateRobotPrivacyState();
    });

    passwordInput.addEventListener('blur', () => {
      state.passwordFocused = false;
      updateRobotPrivacyState();
    });

    togglePasswordBtn.addEventListener('click', () => {
      state.passwordVisible = !state.passwordVisible;
      passwordInput.type = state.passwordVisible ? 'text' : 'password';

      // Swap Eye SVG
      eyeIcon.innerHTML = state.passwordVisible
        ? `<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle>`
        : `<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"></path><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"></path><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"></path><line x1="2" y1="2" x2="22" y2="22"></line>`;

      updateRobotPrivacyState();
    });

    // 4. Sector Chat Preview Switcher (Restaurant / Pharmacy / Gaming)
    sectorChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        sectorChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state.sector = chip.dataset.sector;
        renderUI();
        triggerRobotWave();
      });
    });

    // 5. Forgot Password Inline Toast
    forgotBtn.addEventListener('click', () => {
      const t = i18n[state.lang];
      feedbackBanner.className = 'feedback-banner info visible';
      feedbackBanner.textContent = t.forgotToast;
    });

    const API_BASE = (window.location.origin && window.location.origin.startsWith('http')) ? (window.location.port === '5500' ? 'http://localhost:8000' : window.location.origin) : 'http://localhost:8000';

    // 6. Live Form Submit (Calls /api/auth/login & /api/auth/register)
    document.getElementById('authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const t = i18n[state.lang];
      const email = emailInput.value.trim();
      const password = passwordInput.value.trim();

      if (!email || !password) {
        feedbackBanner.className = 'feedback-banner info visible';
        feedbackBanner.textContent = t.emptyError;
        return;
      }

      const endpoint = state.mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      try {
        const res = await fetch(`${API_BASE}${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok) {
          feedbackBanner.className = 'feedback-banner info visible';
          feedbackBanner.textContent = data.detail || (state.lang === 'ar' ? 'حدث خطأ في المصادقة' : 'Authentication failed');
          return;
        }

        feedbackBanner.className = 'feedback-banner success visible';
        feedbackBanner.textContent = state.mode === 'login' ? t.successLogin : t.successRegister;
        state.token = data.token;
        state.role = data.role;
        state.account = data.user;

        triggerRobotWave();
        if (state.mode === 'register') {
          setTimeout(() => Onboarding.show(), 600);
          return;
        }

        setTimeout(() => (state.role === 'super_admin' ? Admin.show(state.account.email) : Dashboard.show()), 700);
      } catch (err) {
        console.warn('Real API offline, falling back to local session:', err);
        state.account = { email };
        state.role = /^admin@/i.test(email) ? 'super_admin' : 'client';
        feedbackBanner.className = 'feedback-banner success visible';
        feedbackBanner.textContent = state.mode === 'login' ? t.successLogin : t.successRegister;
        triggerRobotWave();
        if (state.mode === 'register') {
          setTimeout(() => Onboarding.show(), 600);
        } else {
          setTimeout(() => (state.role === 'super_admin' ? Admin.show(state.account.email) : Dashboard.show()), 700);
        }
      }
    });


    // Initial render
    renderUI();
