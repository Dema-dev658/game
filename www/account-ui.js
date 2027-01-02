// 2D ARCADE FIGHT — Account modal (login / sign up / reset / profile)
(() => {
  const ACC = window.ACCOUNT, I18N = window.I18N, AUDIO = window.AUDIO;
  if (!ACC || !ACC.enabled) return;

  const TEXT = {
    ko: {
      gateTitle: "로그인하고 시작하기", gateNote: "처음 한 번만 로그인하면 됩니다. 그 뒤에는 인터넷이 없어도 게임할 수 있습니다.", gateSkip: "이번에는 로그인 없이 시작", gateDown: "지금은 서버에 연결할 수 없어 로그인 없이 시작할 수 있습니다. 다음에 켤 때 다시 안내합니다.",
      login: "로그인", signup: "회원가입", account: "계정", email: "이메일", pw: "비밀번호", pwNew: "비밀번호 (8자 이상)", pw2: "비밀번호 확인",
      nick: "닉네임 (2~12자)", save: "저장", forgot: "비밀번호 찾기", back: "로그인으로 돌아가기", sendReset: "재설정 메일 보내기",
      note: "로그인하면 코인, 스킨, 기록이 다른 기기에서도 이어집니다. 이메일은 로그인과 비밀번호 찾기에만 씁니다.",
      syncNow: "지금 동기화", logout: "로그아웃", logoutForce: "저장하지 않고 로그아웃", remove: "계정 삭제", removeGo: "계정 영구 삭제", cancel: "취소",
      removeNote: "계정과 서버에 저장된 기록이 지워지며 되돌릴 수 없습니다. 이 기기의 진행은 게스트로 남습니다. 확인을 위해 비밀번호를 입력하세요.",
      synced: "모든 진행이 저장되었습니다.", pending: "아직 저장하지 않은 진행이 있습니다.", expired: "로그인이 만료되었습니다. 다시 로그인하세요.",
      sent: "가입된 이메일이라면 재설정 메일을 보냈습니다. 스팸함도 확인하세요.", nickSaved: "닉네임을 바꿨습니다.", removed: "계정을 삭제했습니다.",
      e_NETWORK: "서버에 연결할 수 없습니다. 인터넷 연결을 확인하세요.", e_EMAIL_EXISTS: "이미 가입된 이메일입니다.", e_CRED: "이메일 또는 비밀번호가 맞지 않습니다.",
      e_INVALID_EMAIL: "이메일 형식이 올바르지 않습니다.", e_WEAK_PASSWORD: "비밀번호는 8자 이상이어야 합니다.", e_PW2: "비밀번호 확인이 다릅니다.", e_NICK: "닉네임은 2~12자로 입력하세요.",
      e_TOO_MANY_ATTEMPTS_TRY_LATER: "시도가 너무 많았습니다. 잠시 후 다시 해 주세요.", e_USER_DISABLED: "사용이 정지된 계정입니다.",
      e_UNSYNCED: "저장하지 못한 진행이 있습니다. 지금 로그아웃하면 그 진행은 사라집니다.", e_OTHER: "처리하지 못했습니다. 잠시 후 다시 해 주세요."
    },
    en: {
      gateTitle: "Log in to start", gateNote: "You only need to log in once. After that you can play without internet.", gateSkip: "Start without logging in this time", gateDown: "The server can't be reached right now, so you can start without logging in. We'll ask again next time.",
      login: "Log in", signup: "Sign up", account: "Account", email: "Email", pw: "Password", pwNew: "Password (8+ characters)", pw2: "Confirm password",
      nick: "Nickname (2-12 characters)", save: "Save", forgot: "Forgot password", back: "Back to log in", sendReset: "Send reset email",
      note: "Log in to keep your coins, skins and records on every device. Your email is used only for login and password reset.",
      syncNow: "Sync now", logout: "Log out", logoutForce: "Log out without saving", remove: "Delete account", removeGo: "Delete permanently", cancel: "Cancel",
      removeNote: "This deletes your account and its saved data on the server and cannot be undone. Progress on this device stays as a guest. Enter your password to confirm.",
      synced: "All progress is saved.", pending: "Some progress is not saved yet.", expired: "Your login has expired. Please log in again.",
      sent: "If that email is registered, a reset email is on its way. Check spam too.", nickSaved: "Nickname changed.", removed: "Account deleted.",
      e_NETWORK: "Can't reach the server. Check your internet connection.", e_EMAIL_EXISTS: "This email is already registered.", e_CRED: "Wrong email or password.",
      e_INVALID_EMAIL: "That email address is not valid.", e_WEAK_PASSWORD: "Password must be at least 8 characters.", e_PW2: "Passwords do not match.", e_NICK: "Nickname must be 2-12 characters.",
      e_TOO_MANY_ATTEMPTS_TRY_LATER: "Too many attempts. Try again later.", e_USER_DISABLED: "This account is disabled.",
      e_UNSYNCED: "Some progress could not be saved. Logging out now will lose it.", e_OTHER: "Something went wrong. Try again later."
    },
    ja: {
      gateTitle: "ログインして始める", gateNote: "ログインは最初の一度だけです。その後はインターネットがなくても遊べます。", gateSkip: "今回はログインせずに始める", gateDown: "今はサーバーに接続できないため、ログインせずに始められます。次回の起動時にもう一度ご案内します。",
      login: "ログイン", signup: "新規登録", account: "アカウント", email: "メールアドレス", pw: "パスワード", pwNew: "パスワード (8文字以上)", pw2: "パスワード確認",
      nick: "ニックネーム (2~12文字)", save: "保存", forgot: "パスワードを忘れた", back: "ログインに戻る", sendReset: "再設定メールを送る",
      note: "ログインすると、コイン・スキン・記録を他の端末でも引き継げます。メールはログインとパスワード再設定にのみ使います。",
      syncNow: "今すぐ同期", logout: "ログアウト", logoutForce: "保存せずにログアウト", remove: "アカウント削除", removeGo: "完全に削除", cancel: "キャンセル",
      removeNote: "アカウントとサーバーの保存データが削除され、元に戻せません。この端末の進行はゲストとして残ります。確認のためパスワードを入力してください。",
      synced: "すべての進行を保存しました。", pending: "まだ保存していない進行があります。", expired: "ログインの有効期限が切れました。もう一度ログインしてください。",
      sent: "登録済みのメールであれば再設定メールを送りました。迷惑メールもご確認ください。", nickSaved: "ニックネームを変更しました。", removed: "アカウントを削除しました。",
      e_NETWORK: "サーバーに接続できません。通信環境を確認してください。", e_EMAIL_EXISTS: "すでに登録されているメールです。", e_CRED: "メールまたはパスワードが違います。",
      e_INVALID_EMAIL: "メールアドレスの形式が正しくありません。", e_WEAK_PASSWORD: "パスワードは8文字以上にしてください。", e_PW2: "確認用パスワードが一致しません。", e_NICK: "ニックネームは2~12文字で入力してください。",
      e_TOO_MANY_ATTEMPTS_TRY_LATER: "試行回数が多すぎます。しばらくしてからお試しください。", e_USER_DISABLED: "停止されたアカウントです。",
      e_UNSYNCED: "保存できていない進行があります。今ログアウトすると失われます。", e_OTHER: "処理できませんでした。しばらくしてからお試しください。"
    },
    zh: {
      gateTitle: "登录后开始", gateNote: "只需登录一次，之后没有网络也能游玩。", gateSkip: "本次不登录直接开始", gateDown: "目前无法连接服务器，可以不登录直接开始。下次启动时会再次提示。",
      login: "登录", signup: "注册", account: "账号", email: "邮箱", pw: "密码", pwNew: "密码（至少8位）", pw2: "确认密码",
      nick: "昵称（2~12个字符）", save: "保存", forgot: "忘记密码", back: "返回登录", sendReset: "发送重置邮件",
      note: "登录后，金币、皮肤和记录可在其他设备上继续使用。邮箱仅用于登录和找回密码。",
      syncNow: "立即同步", logout: "退出登录", logoutForce: "不保存并退出", remove: "删除账号", removeGo: "永久删除", cancel: "取消",
      removeNote: "账号和服务器上的存档将被删除且无法恢复。本设备的进度会以游客身份保留。请输入密码确认。",
      synced: "所有进度已保存。", pending: "还有未保存的进度。", expired: "登录已过期，请重新登录。",
      sent: "如果该邮箱已注册，重置邮件已发送。请同时查看垃圾邮件。", nickSaved: "昵称已更改。", removed: "账号已删除。",
      e_NETWORK: "无法连接服务器，请检查网络。", e_EMAIL_EXISTS: "该邮箱已注册。", e_CRED: "邮箱或密码不正确。",
      e_INVALID_EMAIL: "邮箱格式不正确。", e_WEAK_PASSWORD: "密码至少需要8位。", e_PW2: "两次输入的密码不一致。", e_NICK: "昵称需为2~12个字符。",
      e_TOO_MANY_ATTEMPTS_TRY_LATER: "尝试次数过多，请稍后再试。", e_USER_DISABLED: "该账号已被停用。",
      e_UNSYNCED: "有进度未能保存，现在退出将会丢失。", e_OTHER: "操作失败，请稍后再试。"
    }
  };
  const L = k => (TEXT[I18N ? I18N.getLang() : "ko"] || TEXT.ko)[k];
  const CRED = ["INVALID_LOGIN_CREDENTIALS", "INVALID_PASSWORD", "EMAIL_NOT_FOUND", "MISSING_PASSWORD"];
  // 사용자가 고칠 수 있는 오류. 이 밖의 실패는 서버나 네트워크 문제로 본다
  const USER_ERRORS = [...CRED, "EMAIL_EXISTS", "INVALID_EMAIL", "MISSING_EMAIL", "WEAK_PASSWORD", "USER_DISABLED", "UNSYNCED"];
  const errText = e => {
    if (!e.code) console.error("[Account]", e);
    return CRED.includes(e.code) ? L("e_CRED") : (L(`e_${e.code}`) || L("e_OTHER"));
  };

  // ---- DOM helpers (사용자 입력은 항상 textContent / value 로만 넣는다) ----
  function el(tag, props, ...kids) {
    const n = Object.assign(document.createElement(tag), props || {});
    n.append(...kids);
    return n;
  }
  const field = (label, props) => {
    const input = el("input", props);
    return { input, node: el("label", { className: "acc-field" }, label, input) };
  };
  const click = fn => () => { AUDIO.sfx("Click"); fn(); };

  const overlay = el("div", { id: "acc-overlay" });
  const title = el("span");
  const body = el("form", { id: "acc-body", noValidate: true });
  overlay.append(el("div", { id: "acc-modal", className: "px-win" },
    el("div", { className: "px-titlebar" }, title, el("button", { type: "button", className: "px-close", id: "acc-close", textContent: "X", onclick: click(close) })),
    body));
  const wrap = document.getElementById("game-wrap");
  wrap.append(overlay);
  wrap.addEventListener("scroll", () => { wrap.scrollTop = 0; }); // overflow: clip 을 모르는 구형 WebView
  // 입력 중인 글자가 게임 조작키로 들어가지 않게 한다
  for (const type of ["keydown", "keyup"]) {
    overlay.addEventListener(type, e => {
      e.stopPropagation();
      if (type === "keydown" && e.key === "Escape" && !e.isComposing) close();
    });
  }

  let view = "login", busy = false, draftEmail = "";
  function open() {
    document.getElementById("play-panel").classList.remove("open");
    show(ACC.getUser() ? "profile" : "login");
    if (ACC.isExpired()) setMsg(L("expired"));
    overlay.classList.add("open");
  }
  function close() { if (!busy && !gated()) overlay.classList.remove("open"); }

  // ---- Login gate ----------------------------------------------------------
  // 이 기기에 계정이 없으면 로비에서 로그인을 요구한다. 한 번 로그인하면 기기에 남으므로 오프라인에서도 통과한다.
  // 서버나 네트워크가 안 될 때는 이번 실행만 로그인 없이 들어갈 수 있다.
  let bypassed = false, serverDown = false;
  const gated = () => !bypassed && !ACC.getUser() && !ACC.isExpired();
  const canBypass = () => gated() && (serverDown || navigator.onLine === false);
  const bypassBox = el("div", { id: "acc-bypass" });
  function syncGate() {
    const on = gated();
    overlay.classList.toggle("gate", on);
    title.textContent = L(on ? "gateTitle" : "account");
    bypassBox.replaceChildren(...(canBypass() ? [
      el("div", { className: "acc-note", textContent: L("gateDown") }),
      button(L("gateSkip"), () => { if (busy) return; bypassed = true; syncGate(); close(); window.GAME_UI.welcome(); })
    ] : []));
  }
  function checkGate() {
    if (!gated()) return;
    document.getElementById("play-panel").classList.remove("open");
    if (!busy) show("signup");
    syncGate();
    overlay.classList.add("open");
  }
  // 로그인이나 가입이 끝난 뒤: 첫 화면이었다면 바로 로비로, 아니면 계정 화면으로
  function signedIn(wasGated) {
    show("profile");
    if (wasGated) { close(); window.GAME_UI.welcome(); }
  }
  window.LOGIN_GATE = { check: checkGate, isGated: gated };
  for (const type of ["online", "offline"]) window.addEventListener(type, () => { if (overlay.classList.contains("open")) syncGate(); });
  // 로그인 창 뒤의 로비가 키 입력에 반응하지 않게 한다
  window.addEventListener("keydown", e => {
    if (overlay.classList.contains("open") && !overlay.contains(e.target)) e.stopImmediatePropagation();
  }, true);

  let msgEl = null;
  function setMsg(text, ok) { msgEl.textContent = text; msgEl.classList.toggle("ok", !!ok); }
  async function run(fn) {
    if (busy) return;
    busy = true; setMsg("");
    const ctrls = [...body.querySelectorAll("button, input")].filter(c => !c.disabled);
    ctrls.forEach(c => { c.disabled = true; });
    try { await fn(); serverDown = false; }
    catch (e) { serverDown = !USER_ERRORS.includes(e.code); setMsg(errText(e)); return e; }
    finally { busy = false; ctrls.forEach(c => { c.disabled = false; }); syncGate(); }
  }
  const submitBtn = text => el("button", { type: "submit", className: "px-btn active acc-wide", textContent: text });
  const button = (text, fn, cls) => el("button", { type: "button", className: cls || "px-btn acc-wide", textContent: text, onclick: click(fn) });
  const emailField = () => field(L("email"), { type: "email", name: "email", autocomplete: "username", maxLength: 254, value: ACC.isExpired() ? ACC.getEmail() : draftEmail, readOnly: ACC.isExpired() });
  const validNick = v => { const n = [...v].length; return n >= 2 && n <= 12; };
  const tabs = () => el("div", { className: "acc-tabs" },
    button(L("login"), () => show("login"), `px-btn${view === "login" ? " active" : ""}`),
    button(L("signup"), () => show("signup"), `px-btn${view === "signup" ? " active" : ""}`));

  function show(next) {
    if (busy) return;
    const prevEmail = body.querySelector('input[name="email"]');
    if (prevEmail && !prevEmail.readOnly) draftEmail = prevEmail.value;
    view = next;
    msgEl = el("div", { className: "acc-msg" });
    msgEl.setAttribute("role", "status");
    body.replaceChildren(...VIEWS[view](), bypassBox);
    syncGate();
  }

  function confirmForceLogout() {
    const e = { code: "UNSYNCED" };
    body.replaceChildren(msgEl, button(L("logoutForce"), () => run(() => ACC.signOut(true)).then(() => show("login"))), button(L("cancel"), open));
    setMsg(errText(e));
  }
  async function logout() {
    const err = await run(() => ACC.signOut(false));
    if (err && err.code === "UNSYNCED") confirmForceLogout();
    else if (!err) show("login");
  }

  const VIEWS = {
    login() {
      const email = emailField(), pw = field(L("pw"), { type: "password", autocomplete: "current-password", maxLength: 128 });
      body.onsubmit = async e => {
        e.preventDefault();
        const wasGated = gated();
        if (!await run(() => ACC.signIn(email.input.value.trim(), pw.input.value))) signedIn(wasGated);
      };
      return [
        ...(ACC.isExpired() ? [] : [tabs()]), email.node, pw.node, msgEl, submitBtn(L("login")),
        el("div", { className: "acc-links" }, button(L("forgot"), () => show("reset"), "acc-link"),
          ...(ACC.isExpired() ? [button(L("logout"), logout, "acc-link danger")] : [])),
        el("div", { className: "acc-note", textContent: L(gated() ? "gateNote" : "note") })
      ];
    },
    signup() {
      const nick = field(L("nick"), { type: "text", autocomplete: "nickname", maxLength: 24 });
      const email = emailField();
      const pw = field(L("pwNew"), { type: "password", autocomplete: "new-password", maxLength: 128 });
      const pw2 = field(L("pw2"), { type: "password", autocomplete: "new-password", maxLength: 128 });
      body.onsubmit = async e => {
        e.preventDefault();
        const n = nick.input.value.trim();
        if (!validNick(n)) return setMsg(L("e_NICK"));
        if (pw.input.value.length < 8) return setMsg(L("e_WEAK_PASSWORD"));
        if (pw.input.value !== pw2.input.value) return setMsg(L("e_PW2"));
        const wasGated = gated();
        if (!await run(() => ACC.signUp(email.input.value.trim(), pw.input.value, n))) signedIn(wasGated);
      };
      return [tabs(), nick.node, email.node, pw.node, pw2.node, msgEl, submitBtn(L("signup")), el("div", { className: "acc-note", textContent: L(gated() ? "gateNote" : "note") })];
    },
    reset() {
      const email = emailField();
      body.onsubmit = async e => {
        e.preventDefault();
        const err = await run(() => ACC.resetPassword(email.input.value.trim()));
        // 가입 여부가 드러나지 않도록 없는 이메일도 같은 안내를 보여준다
        if (!err || err.code === "EMAIL_NOT_FOUND") setMsg(L("sent"), true);
      };
      return [email.node, msgEl, submitBtn(L("sendReset")), el("div", { className: "acc-links" }, button(L("back"), () => show("login"), "acc-link"))];
    },
    profile() {
      const user = ACC.getUser();
      const nick = field(L("nick"), { type: "text", maxLength: 24, value: user.nick });
      const row = el("div", { className: "acc-line" });
      nick.input.replaceWith(row);
      row.append(nick.input, el("button", { type: "submit", className: "px-btn", textContent: L("save") }));
      body.onsubmit = async e => {
        e.preventDefault();
        const n = nick.input.value.trim();
        if (!validNick(n)) return setMsg(L("e_NICK"));
        if (!await run(() => ACC.setNick(n))) setMsg(L("nickSaved"), true);
      };
      const status = () => setMsg(ACC.isDirty() ? L("pending") : L("synced"), !ACC.isDirty());
      status();
      return [
        el("div", { className: "acc-note", textContent: ACC.getEmail() }), nick.node, msgEl,
        button(L("syncNow"), async () => { if (!await run(() => ACC.sync())) status(); }),
        button(L("logout"), logout),
        el("div", { className: "acc-links" }, button(L("remove"), () => show("remove"), "acc-link danger"))
      ];
    },
    remove() {
      const pw = field(L("pw"), { type: "password", autocomplete: "current-password", maxLength: 128 });
      body.onsubmit = async e => {
        e.preventDefault();
        if (!await run(() => ACC.deleteAccount(pw.input.value))) { draftEmail = ""; show("login"); setMsg(L("removed"), true); }
      };
      return [el("div", { className: "acc-note", textContent: L("removeNote") }), pw.node, msgEl, submitBtn(L("removeGo")), button(L("cancel"), () => show("profile"))];
    }
  };

  // ---- Lobby button --------------------------------------------------------
  const btn = document.getElementById("m-account"), lbl = document.getElementById("lbl-account");
  btn.style.display = "";
  btn.onclick = click(open);
  function syncButton() { const u = ACC.getUser(); lbl.textContent = u ? u.nick : L("login"); }
  ACC.onChange(syncButton);
  ACC.onChange(u => { if (u) bypassed = false; else checkGate(); });
  if (I18N) {
    const setLang = I18N.setLang, nextLang = I18N.nextLang;
    I18N.setLang = (...a) => { const r = setLang(...a); syncButton(); if (gated() && !busy && overlay.classList.contains("open")) show(view); return r; };
    I18N.nextLang = (...a) => { const r = nextLang(...a); syncButton(); if (gated() && !busy && overlay.classList.contains("open")) show(view); return r; };
  }
  syncButton();
})();
