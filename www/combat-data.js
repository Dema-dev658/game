// 2D ARCADE FIGHT — 전투 수치 (밸런스는 여기서 조절한다)
// 시간은 모두 프레임이다. 1초 = 60프레임. 파이터별 고유 기술의 데미지와 사거리는 skills.js에 있다.
//
// startup 선딜: 누른 뒤 판정이 나오기까지. active 지속: 판정이 남아 있는 시간. recovery 후딜: 판정이 끝난 뒤 다시 공격할 수 있을 때까지.
// hitstun 맞은 쪽이 굳는 시간, blockstun 막은 쪽이 반격, 점프, 대시를 못 하는 시간, hitstop 맞는 순간 화면이 멈추는 시간.
// 맞혔을 때 이득 = startup + hitstun - (startup + active + recovery). 막혔을 때는 hitstun 대신 blockstun.
// hitbox 공격 박스: 발밑 가운데에서 잰 거리. back/front 뒤/앞, bottom/top 아래/위. 상대의 피격 박스와 겹치면 맞는다.
// 온라인 대전의 규칙이므로 값을 바꾸면 net.js의 PROTO도 올린다.
window.COMBAT = (() => {
  const FPS = 60;
  const MOVES = {
    light1: { startup: 3, active: 2, recovery: 9,  hitstun: 16, blockstun: 9,  hitstop: 5, shake: 5,  dmg: 12, knockback: [240, 90],  hitbox: { back: 0, front: 82, bottom: 40, top: 125 } },
    light2: { startup: 3, active: 2, recovery: 9,  hitstun: 16, blockstun: 9,  hitstop: 5, shake: 5,  dmg: 15, knockback: [240, 90],  hitbox: { back: 0, front: 82, bottom: 40, top: 125 } },
    light3: { startup: 4, active: 3, recovery: 10, hitstun: 14, blockstun: 11, hitstop: 7, shake: 9,  dmg: 18, knockback: [470, 210], hitbox: { back: 0, front: 82, bottom: 30, top: 125 } },
    heavy:  { startup: 7, active: 4, recovery: 19, hitstun: 23, blockstun: 0,  hitstop: 9, shake: 13, dmg: 20, knockback: [300, 480], hitbox: { back: 0, front: 92, bottom: 10, top: 160 } },
    // 필살기의 후딜은 마지막 타격부터 센다. 짧게 여러 번 때리는 타격은 hitstopMulti만큼만 멈춘다
    ult:    { startup: 5, active: 2, recovery: 18, minTotal: 41, hitstun: 23, blockstun: 0, hitstop: 12, hitstopMulti: 4, shake: 19, hitbox: { back: 0, front: 92, bottom: 0, top: 150 } }
  };
  // 공중에서 쓰면 공격 박스가 이만큼 아래로 늘어난다 (내려다보고 때리는 동작)
  const AIR_REACH = 60;
  // 돌진이나 순간이동 끝에 바로 나가는 공격의 선딜
  const QUICK_STARTUP = 2;
  // 피격 박스: 몸의 반너비와 높이. 몸집(scale)이 크면 함께 커진다
  const HURTBOX = { half: 26, height: 130 };
  const THROW = { startup: 6, hold: 19, whiff: 33, recovery: 23, hitstun: 30, hitstop: 8, shake: 15, range: 92, dmg: 18, knockback: [1000, 380] };
  const PARRY = { stun: 48, hitstop: 10, shake: 12 };
  const GUARD_BREAK_STUN = 51;
  const CRIT = { mult: 1.45, hitstop: 2, shake: 5 };   // hitstop, shake는 원래 값에 더한다
  const GUARD = { hitstop: 4, shake: 2.5 };
  // 카운터: 상대가 공격을 꺼내는 중이거나 헛친 뒤 빈틈에 맞혔을 때. dmg는 배율, 나머지는 원래 값에 더하는 프레임과 세기
  const COUNTER = { dmg: 1.2, hitstun: 4, hitstop: 3, shake: 4 };
  const HITSTOP_MAX = 15;
  // 카메라 흔들림: 맞은 방향으로 먼저 밀렸다가 떨면서 잦아든다.
  // frames 세기 1마다 늘어나는 길이와 최소/최대, hz 1초에 오가는 횟수, noise 다른 방향으로 섞는 비율, curve 클수록 빨리 잦아든다
  const SHAKE = { perMag: 1.2, min: 6, max: 26, hz: 15, noise: 0.25, curve: 2 };
  // 맞는 순간 멈춘 동안 맞은 쪽이 떨리는 폭(픽셀)
  const JITTER = 3;
  // 넉백: 매 프레임 속도에 곱하는 값. burst프레임 동안은 덜 줄어 확 밀리고, 그 뒤에는 땅에서 빨리 멈춘다
  const KNOCKBACK = { burst: 4, burstDrag: 0.9, ground: 0.79, air: 0.86 };
  // 공중 콤보: 맞고 떠 있는 동안의 중력 배율. 처음에는 천천히 떨어지고 이어 맞힐수록 무거워진다. lift 공중에서 다시 맞을 때 떠오르는 속도
  const JUGGLE = { gravity: 0.9, perHit: 0.07, max: 1.35, lift: 340, liftDrop: 20, liftMin: 200 };
  // 결과를 알려 주는 색: 몸에 번쩍이는 색과 불꽃, 숫자에 함께 쓴다
  const COLORS = { hit: "#FFF1B8", guard: "#6EC8FF", counter: "#FF4A3D", crit: "#FFC93C" };
  const CHIP = 0.25;            // 막았을 때 들어가는 데미지 비율
  // 입력 버퍼: 아직 움직일 수 없을 때 누른 공격, 점프, 대시, 잡기를 이만큼 기억했다가 풀리는 순간 낸다
  const BUFFER = 8;
  // 캔슬: 공격이 맞으면 후딜을 기다리지 않고 아래 행동으로 이을 수 있다. 헛치거나 막히면 후딜이 끝날 때까지 기다린다
  const CANCEL = { light: ["heavy", "ult", "jump", "dash"], heavy: ["ult", "jump", "dash"], ult: [], throw: [] };
  // 콤보 보정: 상대가 굳어 있는 동안 이어 맞힌 공격 순서대로 곱하는 데미지 비율 (여러 번 때리는 기술은 통째로 한 번)
  const SCALING = [1, 1, 0.9, 0.8, 0.7, 0.6, 0.5];
  // after번째 공격 뒤부터는 하나 이을 때마다 경직이 per프레임씩 짧아진다 (무한 콤보 방지)
  const STUN_DECAY = { after: 6, per: 3, min: 4 };
  const comboScale = n => SCALING[Math.min(n, SCALING.length - 1)];
  const comboStun = (frames, n) => Math.max(STUN_DECAY.min, frames - Math.max(0, n + 1 - STUN_DECAY.after) * STUN_DECAY.per);

  const juggleGravity = n => Math.min(JUGGLE.max, JUGGLE.gravity + n * JUGGLE.perHit);
  const juggleLift = n => Math.max(JUGGLE.liftMin, JUGGLE.lift - n * JUGGLE.liftDrop);
  const shakeFrames = mag => Math.min(SHAKE.max, Math.max(SHAKE.min, Math.round(mag * SHAKE.perMag)));

  // n프레임을 초로. 반 프레임을 빼 두어 소수 오차와 상관없이 정확히 n번째 틱에 끝난다
  const sec = n => (n > 0 ? (n - 0.5) / FPS : 0);
  const move = (kind, step) => MOVES[kind === "light" ? `light${Math.min(3, Math.max(1, step))}` : kind];
  // hits: 필살기처럼 타격이 여러 번이면 마지막 타격의 시각(초)을 더한다
  function total(mv, lastAt = 0) {
    return mv.startup + Math.max(mv.minTotal || 0, Math.round(lastAt * FPS) + (mv.minTotal ? mv.recovery : mv.active + mv.recovery));
  }
  const advantage = (mv, guarded) => mv.startup + (guarded ? mv.blockstun : mv.hitstun) - total(mv);

  // 화면 좌표가 아닌 스테이지 좌표의 네모 [왼쪽, 오른쪽, 아래, 위]
  function hurtbox(a) {
    const k = Math.max(1, a.scale || 1), w = HURTBOX.half * k;
    return [a.x - w, a.x + w, a.y, a.y + HURTBOX.height * k];
  }
  // h.range / h.back은 상대 몸 가운데까지의 거리라서 몸의 반너비만큼 뺀다
  function hitbox(a, mv, h) {
    const b = mv.hitbox;
    const front = h && h.range ? h.range - HURTBOX.half : b.front, back = h && h.back ? h.back - HURTBOX.half : b.back;
    const x0 = a.facing > 0 ? a.x - back : a.x - front, x1 = a.facing > 0 ? a.x + front : a.x + back;
    return [x0, x1, a.y + b.bottom - (a.y > 14 ? AIR_REACH : 0), a.y + b.top];
  }
  const overlap = (p, q) => p[0] <= q[1] && q[0] <= p[1] && p[2] <= q[3] && q[2] <= p[3];

  return { FPS, MOVES, AIR_REACH, QUICK_STARTUP, HURTBOX, THROW, PARRY, GUARD_BREAK_STUN, CRIT, GUARD, COUNTER, HITSTOP_MAX, SHAKE, JITTER, KNOCKBACK, JUGGLE, COLORS, CHIP, BUFFER, CANCEL, SCALING, STUN_DECAY, comboScale, comboStun, juggleGravity, juggleLift, shakeFrames, sec, move, total, advantage, hurtbox, hitbox, overlap };
})();
