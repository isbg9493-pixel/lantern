"""열두 등불 흐름 시험: 데모 저장소(가짜 반 18명) + 진짜 화면(3D 는 소프트웨어 렌더링).
   python3 tools/e2e.py  → 마지막 줄 '모두 통과'.  화면 사진은 tools/shots/ (커밋하지 않는다)

   보는 것: 조종판에서 시작 → 학생(모습 고르기·오프닝·지도·마을·대화·퀘스트 종류별·불씨) → 교사(현황·글 보기·돌려보내기·퀘스트 더하기)
            → 교실 화면(숫자·문 열기·점등식·투표 결과) → 5일 뒤 학생 화면(일기·점등·열린 길) · 휴대폰 간단 보기
"""
import os, sys, threading, http.server, functools
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SH = os.path.join(ROOT, 'tools', 'shots'); os.makedirs(SH, exist_ok=True)
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT); H.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/' % srv.server_address[1]
fails, errs = [], []
def ok(name, cond):
    print(('  ✅ ' if cond else '  ❌ ') + name)
    if not cond: fails.append(name)

with sync_playwright() as p:
    chrome = '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None
    br = p.chromium.launch(executable_path=chrome, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'])
    ctx = br.new_context(viewport={'width': 1180, 'height': 820})
    ctx.route('**/cdn.jsdelivr.net/**', lambda r: r.abort())
    ctx.add_init_script('window.__LT_AUTO = true; window.__LT_LOCK = true; try { localStorage.setItem("lt_mute", "true"); } catch (e) {}')   # 확인 창은 늘 '예', 글자는 한 번에, 소리 끔
    def page(url, w=1180, h=820):
        pg = ctx.new_page(); pg.set_viewport_size({'width': w, 'height': h})
        pg.on('pageerror', lambda e: errs.append('PAGEERR ' + url + ' ' + str(e)))
        pg.on('console', lambda m: errs.append('CONSOLE ' + m.text) if m.type == 'error' and 'ERR_FAILED' not in m.text and '404' not in m.text else None)
        pg.goto(URL + url); pg.wait_for_timeout(900); return pg
    def talk_through(pg, n=12):
        for _ in range(n):
            if pg.locator('.talk-card').count() == 0: pg.wait_for_timeout(250)
            if pg.locator('.talk-card').count() == 0: break
            pg.locator('.talk-card').click(); pg.wait_for_timeout(140)
    def shot(pg, name): pg.screenshot(path=os.path.join(SH, name + '.png'))
    T = lambda pg, sel: pg.locator(sel).first.inner_text()

    def areas_block():
            print('⑥-2 장소: 거점 마을 밖으로 (점등 뒤라 길이 모두 열려 있다)')
            # '남은 날 돌리기'는 이 학생 몫까지 가짜로 채운다 → 장소 퀘스트 기록만 지우고 직접 해 본다
            d.evaluate('(async()=>{const H=(await import("./js/hub.js")).HUB;await H.update({"lantern/done/s03/a1_find":null,"lantern/done/s03/a2_errand":null,"lantern/done/s03/a3_ruin":null})})()'); d.wait_for_timeout(600)
            s.bring_to_front(); s.wait_for_timeout(600)
            def closeall(pg):
                for _ in range(6):
                    talk_through(pg)
                    c = pg.locator('.sheet [data-close]')
                    if c.count() and c.first.is_visible(): c.first.click(); pg.wait_for_timeout(450)
                    elif pg.locator('.sheet-back').count(): pg.wait_for_timeout(400)
                    elif pg.locator('.cut-next').count(): pg.click('.cut-next'); pg.wait_for_timeout(300)
                    else: break
            def walk(pg, key, sel='.sheet, .talk'):
                pg.evaluate('k=>__A.V.goTo(k)', key)
                for _ in range(200):      # 소프트웨어 렌더링은 걸음이 느리다(먼 곳은 1분쯤)
                    pg.wait_for_timeout(400)
                    if pg.locator(sel).count(): return True
                return False
            closeall(s)
            print('     지금:', s.evaluate('JSON.stringify([document.body.dataset.view, __A.view, __A.simple, document.getElementById("main").hidden, document.querySelectorAll(".sheet-back,.talk,.cut,.over").length])'))
            s.evaluate('__A.hook.town()'); s.wait_for_timeout(2500); closeall(s)
            s.click('#btnPlace'); s.wait_for_timeout(400); ok('장소 창: 마을 + 4곳', s.locator('.sheet [data-go]').count() == 5); shot(s, '40-places')
            s.locator('.sheet [data-go="river"]').click(); s.wait_for_timeout(3500)
            ok('냇가 나루로 이동', s.evaluate('__A.area') == 'river' and s.evaluate('!!__A.V')); shot(s, '41-river')
            ok('가 본 곳으로 기억', s.evaluate('!!__A.me.seen.wriver'))
            ok('걸어가서 두루마리를 줍는다', walk(s, 'find:fr4', '.note-box') and s.evaluate('!!__A.me.seen.fr4')); shot(s, '42-find'); closeall(s)
            for f in ('fr1', 'fr2', 'fr3', 'fr5'): s.evaluate('k=>__A.hook.talk("find:"+k)', f); s.wait_for_timeout(500); closeall(s)
            closeall(s); s.wait_for_timeout(600)
            ok('미르에게 걸어가면 건네기 창', walk(s, 'mir', '#fOk, .talk')); talk_through(s); s.wait_for_timeout(600); shot(s, '43-find-give')
            if not s.locator('#fOk').count(): print('     진단:', s.evaluate('JSON.stringify([__A.me.seen, __A.area, __A.talking, (document.querySelector(".sheet")||{}).innerText||""])')[:400])
            s.click('#fOk'); s.wait_for_timeout(900); ok('찾기 퀘스트 완수', s.evaluate('!!__A.done.a1_find')); closeall(s)
            # 심부름: 마을 글샘 → 고갯길 솔 → 다시 글샘
            s.evaluate('__A.hook.talk("to:town")'); s.wait_for_timeout(3000); ok('나가는 길로 마을에 돌아옴', s.evaluate('__A.area') == 'town')
            s.evaluate('__A.hook.run("a2_errand")'); s.wait_for_timeout(500); talk_through(s); s.wait_for_timeout(500)
            ok('편지를 받는다', s.evaluate('!!__A.me.seen.er1')); closeall(s)
            s.evaluate('__A.hook.travel("pass")'); s.wait_for_timeout(3500); shot(s, '44-pass')
            ok('고갯길 맨 위까지 걸어 올라가 편지를 전한다', walk(s, 'sol', '.talk')); talk_through(s); s.wait_for_timeout(600); shot(s, '45-pass-top')
            if not s.evaluate('!!__A.me.seen.er2'):      # 등불 단계 장면이 먼저 끼어들었으면 한 번 더 말을 건다
                print('     (끼어든 장면이 있어 다시 말 걸기)'); s.wait_for_timeout(800); talk_through(s); s.evaluate('__A.hook.talk("sol")'); s.wait_for_timeout(900); talk_through(s); s.wait_for_timeout(700)
            ok('전했다고 기억', s.evaluate('!!__A.me.seen.er2'))
            s.evaluate('__A.hook.travel("town")'); s.wait_for_timeout(3000)
            s.evaluate('__A.hook.run("a2_errand")'); s.wait_for_timeout(500); talk_through(s); s.wait_for_timeout(500)
            s.fill('#fT', '친구와 한 약속을 끝까지 지키고 싶어요.'); s.click('#fOk'); s.wait_for_timeout(900)
            ok('심부름 퀘스트 완수', s.evaluate('!!__A.done.a2_errand')); closeall(s)
            # 모둠 석등
            s.evaluate('__A.hook.travel("ruin")'); s.wait_for_timeout(3500)
            ok('석등으로 걸어가면 맡기 창', walk(s, 'spot:3', '.sheet, .talk')); talk_through(s); s.wait_for_timeout(500); shot(s, '46-ruin')
            s.fill('#fT', '준비물을 빌려줄게요.'); s.click('#fOk'); s.wait_for_timeout(1200)
            ok('석등 퀘스트 완수(3번)', str(s.evaluate('__A.done.a3_ruin.v')).startswith('3|')); closeall(s)
            d.bring_to_front(); d.wait_for_timeout(1500); s.bring_to_front(); s.wait_for_timeout(1200)
            ok('모둠 석등 현황이 올라온다(이름 없이 수만)', s.evaluate('(()=>{const g=(__A.pub||{}).grp||{};const v=g[__A.gid];return !!v&&v[0]>=1&&v[1]>=2&&JSON.stringify(g).indexOf("s0")<0})()'))
            s.evaluate('__A.hook.travel("hill")'); s.wait_for_timeout(3500); shot(s, '47-hill')
            ok('뒷산 마루: 모두의 문까지 걸어가면 일기', walk(s, 'gate', '.sheet, .talk, .cut')); closeall(s)
            s.evaluate('__A.hook.travel("town")'); s.wait_for_timeout(2500)


    if os.environ.get('ACT2'):      # 액트 2(새싹 숲)만 빨리 보기: 숲 마을·건너편 사람·다리·장소 4곳이 뜨고 퀘스트 창이 열리는지
        d = page('demo.html?demo=1&as=t&stage=s02'); d.click('#dReset'); d.wait_for_timeout(900); d.click('#dStart'); d.wait_for_timeout(900)
        s = page('index.html?demo=1&as=s03'); s.wait_for_timeout(1500); s.locator('.ch-btn').nth(4).click(); s.click('#chOk'); s.wait_for_timeout(900)
        s.wait_for_timeout(2500); shot(s, '60-act2-opening'); ok('액트 2 오프닝', s.locator('.cut').count() == 1)
        ok('오프닝: 앞 마을에서 이 마을로 길이 이어진다(대륙 장면)', s.locator('.cw.m-road .cw-node').count() == 12 and s.locator('.cw .rd.draw').count() == 1)
        for _ in range(4): s.click('.cut-next'); s.wait_for_timeout(350)
        s.wait_for_timeout(900); shot(s, '61-act2-map'); ok('지도에서 새싹 숲이 열려 있다', s.locator('.mnode.can').count() == 1 and '새싹 숲' in s.locator('.mnode.can').inner_text())
        s.locator('.mnode.can').click(); s.wait_for_timeout(3500)
        for _ in range(12):
            talk_through(s); s.wait_for_timeout(300)
        ok('숲 마을 3D 가 뜬다', s.evaluate('!!__A.V && __A.cfg.stage == "s02"')); shot(s, '62-act2-town')
        s.click('#btnTodo'); s.wait_for_timeout(400); ok('1장 할 일: 불씨 당번 + 나의 다른 점', s.locator('.q-card').count() == 2); shot(s, '63-act2-todo'); s.keyboard.press('Escape'); s.wait_for_timeout(500)
        # 데모 구경: 잠금을 풀면 모든 장소·다리가 열리고, 지도에서 다른 마을도 누를 수 있다
        s.evaluate('window.__LT_LOCK = false'); s.click('#btnPlace'); s.wait_for_timeout(500)
        ok('데모 구경: 장소가 모두 열려 있다', T(s, '.sheet').count('가기 ›') == 4 and '문이 나타나는 날' not in T(s, '.sheet')); shot(s, '63-act2-openall'); s.keyboard.press('Escape'); s.wait_for_timeout(300)
        s.click('#btnMap'); s.wait_for_timeout(700); ok('데모 구경: 지도에서 다른 마을(시작 마을)도 누를 수 있다', s.locator('button.mnode.peek').count() == 1 and '시작 마을' in s.locator('button.mnode.peek').inner_text()); shot(s, '63-act2-peek')
        s.evaluate('window.__LT_LOCK = true'); s.locator('.mnode.can').click(); s.wait_for_timeout(2500)
        def walk2(key, sel):
            s.evaluate('k=>__A.V.goTo(k)', key)
            for _ in range(200):
                s.wait_for_timeout(400)
                if s.locator(sel).count(): return True
            return False
        ok('토리(불씨 당번)에게 걸어가 말 걸기', walk2('tori', '.talk, .sheet')); talk_through(s); s.wait_for_timeout(500); shot(s, '64-act2-duty')
        s.keyboard.press('Escape'); s.wait_for_timeout(500)
        ok('냇물 건너편 할머니에게 다리 머리에서 말 걸기', walk2('ppul', '.talk')); shot(s, '65-act2-far'); talk_through(s); s.wait_for_timeout(400)
        ok('다리는 아직 끊어져 있다', s.evaluate('!__A.me.seen.brg'))
        s.evaluate('__A.V.put(-5.2, 6.2); __A.V.walkTo(8, 6.2)'); s.wait_for_timeout(6000); ok('끊어진 다리는 못 건넌다', s.evaluate('__A.V.info().P.x') < 0)
        d.evaluate('(async()=>{const {setCfg}=await import("./js/sync.js");await setCfg({lit:Date.now(),gateOpen:Date.now()})})()'); s.wait_for_timeout(2500)
        for _ in range(40):
            if not s.evaluate('__A.talking') and not s.locator('.cut, .sheet-back, .talk').count(): break
            talk_through(s)
            if s.locator('.cut-next').count(): s.click('.cut-next')
            elif s.locator('.sheet [data-close]').count() and s.locator('.sheet [data-close]').last.is_visible(): s.locator('.sheet [data-close]').last.click()
            s.wait_for_timeout(450)
        s.evaluate('__A.V.put(-5.2, 6.2); __A.V.walkTo(8, 6.2)'); s.wait_for_timeout(18000); ok('점등 뒤에는 다리를 건넌다', s.evaluate('__A.V.info().P.x') > 2); shot(s, '66-act2-bridge')
        for a in ('sprout', 'windy', 'upper', 'root'):
            s.evaluate('k=>__A.hook.travel(k)', a); s.wait_for_timeout(3800); ok('장소 %s 3D' % a, s.evaluate('__A.area') == a and s.evaluate('!!__A.V')); shot(s, '67-act2-' + a)
            if a == 'sprout':
                s.evaluate('__A.hook.talk("find:sd1")'); s.wait_for_timeout(700); ok('씨앗을 찾으면 쪽지', '씨앗' in s.locator('.sheet').last.inner_text()); shot(s, '68-act2-seed'); s.locator('.sheet [data-close]').last.click(); s.wait_for_timeout(500)
            if a == 'upper':
                s.evaluate('__A.hook.talk("spot:2")'); s.wait_for_timeout(600); talk_through(s); s.wait_for_timeout(500); ok('다리 등 맡기 창', '다리 등' in s.locator('.sheet').last.inner_text()); shot(s, '69-act2-lamp')
                s.fill('#fT', '네 생각은 어때? 하고 물어봐 줬을 때'); s.click('#fOk'); s.wait_for_timeout(1200); ok('모둠 퀘스트 완수', s.evaluate('!!__A.done.a3_lamp'))
                for _ in range(6):
                    talk_through(s)
                    if s.locator('.sheet [data-close]').count() and s.locator('.sheet [data-close]').last.is_visible(): s.locator('.sheet [data-close]').last.click()
                    s.wait_for_timeout(400)
        t = page('teacher.html?demo=1&as=t'); t.wait_for_timeout(1500); ok('교사 화면이 액트 2 로 열린다', '새싹 숲' in t.locator('body').inner_text()); shot(t, '70-act2-teacher')
        print('\n'.join(errs)); print('실패 %d개: %s' % (len(fails), ', '.join(fails)) if fails else '액트 2 시험 통과'); br.close(); sys.exit(1 if fails or errs else 0)
    if os.environ.get('AREAS_ONLY'):      # 장소만 빨리 보기: 새 판을 시작하고 바로 점등해 길을 모두 연 뒤 장소 시험만 돈다
        d = page('demo.html?demo=1&as=t'); d.click('#dReset'); d.wait_for_timeout(900); d.click('#dStart'); d.wait_for_timeout(900)
        d.evaluate('(async()=>{const {setCfg}=await import("./js/sync.js");await setCfg({lit:Date.now(),gateOpen:Date.now()})})()'); d.wait_for_timeout(500)
        s = page('index.html?demo=1&as=s03'); s.wait_for_timeout(1500); s.locator('.ch-btn').nth(4).click(); s.click('#chOk'); s.wait_for_timeout(700)
        for _ in range(4): s.click('.cut-next'); s.wait_for_timeout(350)
        s.wait_for_timeout(800); areas_block()
        print('\n'.join(errs)); print('실패 %d개: %s' % (len(fails), ', '.join(fails)) if fails else '장소 시험 통과'); br.close(); sys.exit(1 if fails or errs else 0)
    if not os.environ.get("ONLY_REAL"):
        print('① 조종판: 시작')
        d = page('demo.html?demo=1&as=t')
        d.click('#dReset'); d.wait_for_timeout(900)
        ok('처음에는 마을이 안 열려 있다', d.locator('#dStart').count() == 1)
        d.click('#dStart'); d.wait_for_timeout(900)
        ok('시작하면 조종 단추가 바뀐다', d.locator('#dSim').count() == 1)
        ok('목표 300', '0 / 300' in T(d, '.kv'))

        print('② 학생: 처음 들어오기')
        s = page('index.html?demo=1&as=s03'); s.wait_for_timeout(1500)
        ok('모습 고르기 창', s.locator('.ch-btn').count() == 12)
        ok('3D 얼굴 사진이 나온다', s.locator('.ch-btn img').count() == 12)
        shot(s, '01-char'); s.locator('.ch-btn').nth(4).click(); s.click('#chOk'); s.wait_for_timeout(700)
        ok('오프닝 컷신', s.locator('.cut').count() == 1); s.wait_for_timeout(1500); shot(s, '02-opening')
        ok('오프닝: 대륙 지도 위 열두 등이 켜져 있다', s.locator('.cw.m-tour .cw-node.on').count() == 12)
        s.click('.cut-next'); s.wait_for_timeout(9500); ok('안개: 시작 마을 등만 남는다', s.locator('.cw.m-fog .cw-node.on').count() == 1); shot(s, '02-opening-fog'); s.click('.cut-next'); s.wait_for_timeout(1200); shot(s, '02-opening-ember')
        for _ in range(2): s.click('.cut-next'); s.wait_for_timeout(350)
        s.wait_for_timeout(600)
        ok('세계 지도', s.locator('.map-svg').count() == 1 and s.locator('.mnode.can').count() == 1); shot(s, '03-map')
        s.locator('.mnode.can').click(); s.wait_for_timeout(2500)
        ok('마을 3D + 첫 인사', s.evaluate('document.body.dataset.view') == 'town' and s.locator('.talk').count() == 1); shot(s, '04-town-hello')
        talk_through(s); s.wait_for_timeout(600); talk_through(s); s.wait_for_timeout(400)
        ok('처음 본 장면은 기억한다', s.evaluate('!!(__A.me.seen||{}).hello && !!(__A.me.seen||{}).d1'))
        shot(s, '05-town')

        print('③ 학생: 퀘스트')
        s.click('#btnTodo'); s.wait_for_timeout(400)
        ok('오늘 할 일: 불씨 당번 + 이름표', s.locator('.q-card').count() == 2); shot(s, '06-todo')
        s.locator('.q-card[data-q="d1_tag"]').click(); s.wait_for_timeout(300); talk_through(s)
        s.wait_for_timeout(300); s.click('#fOk'); s.wait_for_timeout(200)
        ok('짧으면 안 받는다', '글자 이상' in T(s, '.f-err'))
        s.fill('#fT', '나는 약속을 잘 지키는 길잡이예요.'); shot(s, '07-quest-text'); s.click('#fOk'); s.wait_for_timeout(700)
        ok('완수 저장', s.evaluate('!!__A.done.d1_tag')); talk_through(s)
        s.wait_for_timeout(300)
        ok('오늘 내 불씨 1', T(s, '#fuel b') == '1')
        # 불씨 당번(데모 체크)
        s.click('#btnTodo'); s.wait_for_timeout(300); s.locator('.q-card[data-q="duty"]').click(); s.wait_for_timeout(300); talk_through(s); s.wait_for_timeout(300)
        shot(s, '08-duty'); s.click('#demoChk'); s.wait_for_timeout(600); talk_through(s); s.wait_for_timeout(300)
        ok('체크 하나 = 책임 불씨 1', T(s, '#fuel b') == '2')
        # 사람을 눌러 걸어가서 말 걸기 (한울 → 불씨 당번)
        s.evaluate('__A.V.goTo("hanul")')
        for _ in range(40):      # 소프트웨어 렌더링은 느려서 넉넉히 기다린다
            s.wait_for_timeout(400)
            if s.locator('.sheet').count() or s.locator('.talk').count(): break
        ok('사람을 누르면 걸어가서 창이 뜬다', s.locator('.sheet').count() == 1 or s.locator('.talk').count() == 1); shot(s, '09-walk-talk')
        talk_through(s); s.wait_for_timeout(500)
        if s.locator('.sheet [data-close]').count(): s.locator('.sheet [data-close]').first.click()
        s.wait_for_timeout(400)
        # 키보드 조작: Space 말 걸기 · W 걷기 · M 지도 ↔ 마을
        s.wait_for_timeout(400); s.keyboard.press(' '); s.wait_for_timeout(900)
        ok('키보드: 가까운 사람 앞에서 Space → 말 걸기', s.locator('.sheet').count() == 1 or s.locator('.talk').count() == 1)
        for _ in range(8):
            if s.locator('.talk').count(): s.keyboard.press('Enter'); s.wait_for_timeout(200)
        s.wait_for_timeout(300)
        ok('키보드: Enter 로 대화를 넘긴다', s.locator('.talk').count() == 0)
        if s.locator('.sheet').count(): s.keyboard.press('Escape'); s.wait_for_timeout(500)
        ok('키보드: Esc 로 창을 닫는다', s.locator('.sheet').count() == 0)
        z0 = s.evaluate('__A.V.info().P'); s.keyboard.down('s'); s.wait_for_timeout(2500); s.keyboard.up('s'); z1 = s.evaluate('__A.V.info().P')
        ok('키보드: S 를 누르고 있으면 걷는다', abs(z1['x'] - z0['x']) + abs(z1['z'] - z0['z']) > 0.5)
        # 한글 입력 상태(맥북): 키 이름은 'ㅈ' 이지만 자판 자리(KeyW)로 걷는다
        z0 = s.evaluate('__A.V.info().P'); s.evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'ㅈ',code:'KeyW',bubbles:true}))"); s.wait_for_timeout(2000); s.evaluate("window.dispatchEvent(new KeyboardEvent('keyup',{key:'ㅈ',code:'KeyW',bubbles:true}))"); z1 = s.evaluate('__A.V.info().P')
        ok('키보드: 한글 입력 상태에서도 걷는다', abs(z1['x'] - z0['x']) + abs(z1['z'] - z0['z']) > 0.5)
        s.keyboard.press('m'); s.wait_for_timeout(500); ok('키보드: M → 지도', s.evaluate('document.body.dataset.view') == 'map')
        s.keyboard.press('m'); s.wait_for_timeout(900); ok('키보드: M → 다시 마을', s.evaluate('document.body.dataset.view') == 'town')
        ok('키보드 안내가 보인다', s.locator('#keyHint').is_visible())

        print('④ 교사·교실 화면: 1일째')
        d.bring_to_front(); d.click('#dSim'); d.wait_for_timeout(1500)
        tot1 = d.evaluate('document.querySelector(".kv b").textContent')
        ok('가짜 친구들이 활동하면 불씨가 모인다 (' + tot1 + ')', int(tot1.split('/')[0]) > 40)
        t = page('teacher.html?demo=1&as=t'); t.wait_for_timeout(900)
        ok('교사: 현황 표 18명', t.locator('tbody tr').count() == 18); shot(t, '10-teacher-today')
        t.locator('[data-tab="quest"]').click(); t.wait_for_timeout(300); shot(t, '11-teacher-quest')
        t.locator('[data-ans="d1_tag"]').click(); t.wait_for_timeout(300)
        ok('글 모아 보기에 김도윤 글', '약속을 잘 지키는' in T(t, '#ansL'))
        t.locator('[data-back="s03"]').click(); t.wait_for_timeout(700)
        ok('돌려보내면 표시된다', '돌려보냄' in T(t, '#ansL')); shot(t, '12-teacher-back')
        s.bring_to_front(); s.wait_for_timeout(1200)
        ok('돌려보낸 퀘스트는 불씨에서 빠진다', T(s, '#fuel b') == '1')
        s.click('#btnTodo'); s.wait_for_timeout(300); ok('학생에게 다시 해 보라고 뜬다', s.locator('.back-box').count() == 1); shot(s, '13-student-back')
        s.locator('.q-card[data-q="d1_tag"]').click(); s.wait_for_timeout(300); talk_through(s); s.wait_for_timeout(300)
        s.fill('#fT', '나는 끝까지 해내는 길잡이예요.'); s.click('#fOk'); s.wait_for_timeout(900); talk_through(s); s.wait_for_timeout(500)
        ok('다시 내면 불씨가 돌아온다', T(s, '#fuel b') == '2')
        t.bring_to_front(); t.locator('.sheet [data-close]').click(); t.wait_for_timeout(300)
        t.fill('#nqT', '수학 익힘 42쪽 끝내기'); t.fill('#nqX', '다 풀고 채점까지 하면 눌러요.'); t.click('#nqGo'); t.wait_for_timeout(900)
        if not (t.locator('.q-row').count() == 13 and t.input_value('#nqT') == ''): print('     진단:', t.locator('.q-row').count(), repr(t.input_value('#nqT')), t.locator('.sheet').count(), T(t, '.toast') if t.locator('.toast').count() else '')
        ok('교사: 퀘스트 더하기', t.locator('.q-row').count() == 13 and t.input_value('#nqT') == '')
        s.bring_to_front(); s.wait_for_timeout(1200); s.click('#btnTodo'); s.wait_for_timeout(300)
        if s.locator('.q-card').count() not in (3, 4): print('     진단:', s.locator('.q-card').count(), s.locator('.sheet').count(), s.evaluate('JSON.stringify([Object.keys(__A.quests), __A.talking, document.querySelectorAll(".talk").length, [...document.querySelectorAll(".q-card")].map(x=>x.dataset.q)])')); shot(s, 'xx-diag')
        ok('학생에게 새 퀘스트가 보인다 (+ 길이 열렸으면 장소 퀘스트)', s.locator('.q-card').count() in (3, 4))
        s.locator('.q-card').nth(1).click(); s.wait_for_timeout(300); talk_through(s); s.wait_for_timeout(300); s.click('#fOk'); s.wait_for_timeout(900); talk_through(s); s.wait_for_timeout(500)
        ok('[했어요] 퀘스트 완수 → 지혜 2', T(s, '#fuel b') == '3')
        tv = page('tv.html?demo=1&as=t', 1920, 1080); tv.wait_for_timeout(2500)
        ok('교실 화면: 숫자', int(T(tv, '#tvTotal')) > 40); shot(tv, '14-tv-day1')

        if os.environ.get('STOP_AT') == '4': print('(여기까지)'); br.close(); sys.exit(0)
        print('⑤ 2~3일째: 퀘스트 종류')
        d.bring_to_front(); d.click('#dNext'); d.wait_for_timeout(1200)
        s.bring_to_front(); s.reload(); s.wait_for_timeout(2500); talk_through(s); s.wait_for_timeout(500); talk_through(s)
        ok('2일째', '2일째' in T(s, '#pillName'))
        s.click('#btnTodo'); s.wait_for_timeout(300); s.locator('.q-card[data-q="d2_pillar"]').click(); s.wait_for_timeout(300); talk_through(s); s.wait_for_timeout(300)
        s.click('#fOk'); ok('둘 다 골라야 한다', '모두 골라' in T(s, '.f-err'))
        s.locator('.opt-col[data-g="b"] .opt').nth(1).click(); s.locator('.opt-col[data-g="h"] .opt').nth(3).click(); shot(s, '15-pick2'); s.click('#fOk'); s.wait_for_timeout(700); talk_through(s)
        ok('기둥 고르기 저장 b2h4', s.evaluate('__A.done.d2_pillar.v') == 'b2h4')
        d.bring_to_front(); d.click('#dSim'); d.wait_for_timeout(1200); d.click('#dNext'); d.wait_for_timeout(1200)
        s.bring_to_front(); s.reload(); s.wait_for_timeout(2500); talk_through(s); s.wait_for_timeout(500); talk_through(s)
        s.click('#btnTodo'); s.wait_for_timeout(300); shot(s, '16-todo-day3')
        ok('밀린 일 표시', '밀린 일' in T(s, '.q-list'))
        s.locator('.q-card[data-q="d3_avg"]').click(); s.wait_for_timeout(300); talk_through(s); s.wait_for_timeout(300)
        ans = s.evaluate('(async()=>{const C=await import("./js/calc.js");const H=(await import("./js/hub.js")).HUB;return C.avgProblem(H.sid+H.today()).avg})()')
        s.fill('#fN', str(ans + 1)); s.click('#fOk'); s.wait_for_timeout(300)
        ok('틀리면 도움말', s.locator('#fH').is_visible()); shot(s, '17-avg')
        s.fill('#fN', str(ans)); s.click('#fOk'); s.wait_for_timeout(700); talk_through(s)
        ok('맞히면 완수(2번 만에)', s.evaluate('__A.done.d3_avg.v') == 2)
        s.click('#btnTodo'); s.wait_for_timeout(300); s.locator('.q-card[data-q="d3_thanks"]').click(); s.wait_for_timeout(300); talk_through(s); s.wait_for_timeout(300)
        s.locator('.fr').nth(2).click(); s.fill('#fT', '준비물을 빌려줘서 고마웠어.'); shot(s, '18-praise'); s.click('#fOk'); s.wait_for_timeout(800); talk_through(s)
        ok('칭찬 쪽지가 우체통 기록에 들어간다', s.evaluate('(async()=>{const H=(await import("./js/hub.js")).HUB;const p=await H.get("portal/praise");const k=Object.keys(p||{});return k.length===1&&p[k[0]].from==="s03"&&!!(await H.get("portal/inbox/"+p[k[0]].to+"/"+k[0]))})()'))
        ok('마음 불씨', s.evaluate('__A.done.d3_thanks.v') == 'sent')

        print('⑥ 남은 날 돌리기 → 문·점등·투표')
        d.bring_to_front(); d.click('#dAll'); d.wait_for_timeout(9000); shot(d, '19-demo-end')
        tot = d.evaluate('document.querySelector(".kv b").textContent'); print('     끝 불씨:', tot)
        ok('5일이면 목표를 채운다', int(tot.split('/')[0]) >= 300)
        lit_day = d.evaluate('(async()=>{const {S}=await import("./js/sync.js");let a=0,i=0;for(const dd of S.res.dates){i++;a+=(S.res.days[dd]||{sum:0}).sum;if(a>=S.cfg.target)return i}return 0})()')
        print('     목표를 채운 날:', lit_day, '일째'); ok('4~5일째에 찬다', lit_day in (4, 5))
        gate_open = d.evaluate('(async()=>{const {S}=await import("./js/sync.js");return !!S.cfg.gateOpen && !!S.res.gateDate})()')
        print('     문:', '열림' if gate_open else '안 열림(가짜 친구 가운데 빠진 사람이 있었다 — 운에 달렸다. 문은 ⑦에서 따로 본다)')
        tv.bring_to_front(); tv.reload(); tv.wait_for_timeout(3000); shot(tv, '20-tv-lit')
        ok('교실 화면: 투표 결과 단추', tv.locator('#btnVote').is_visible())
        tv.click('#btnVote'); tv.wait_for_timeout(900)
        if tv.locator('.sheet [data-w]').count(): shot(tv, '21-tv-tie'); tv.locator('.sheet [data-w]').first.click()      # 가짜 반 투표가 동수면 선생님이 고른다
        tv.wait_for_timeout(1600); shot(tv, '21-tv-vote'); ok('투표 결과 판', tv.locator('.vres').count() == 1)
        if tv.locator('.sheet [data-w]').count(): tv.locator('.sheet [data-w]').first.click(); tv.wait_for_timeout(1200)
        tv.locator('.over .btn').click(); tv.wait_for_timeout(500)
        s.bring_to_front(); s.reload(); s.wait_for_timeout(2600); shot(s, '22-student-after')
        for _ in range(6):
            if s.locator('.sheet [data-close]').count(): s.locator('.sheet [data-close]').first.click(); s.wait_for_timeout(400)
            if s.locator('.cut-next').count(): s.click('.cut-next'); s.wait_for_timeout(400)
            talk_through(s); s.wait_for_timeout(400)
        ok('학생: 점등 장면을 봤다(문이 열렸으면 일기도)', s.evaluate('!!__A.me.seen.lit') and (not gate_open or s.evaluate('!!__A.me.seen.gate')))
        s.wait_for_timeout(1500); shot(s, '23-town-lit')
        s.click('#btnMap'); s.wait_for_timeout(600); shot(s, '24-map-lit'); ok('지도: 켜진 마을', s.locator('.mnode.lit').count() == 1)

        areas_block()

        print('⑦ 문 열기·점등식 단추(교실 화면) — 새 판에서 직접 눌러 본다')
        d.bring_to_front(); d.click('#dReset'); d.wait_for_timeout(1200); d.click('#dStart'); d.wait_for_timeout(800)
        d.evaluate('(async()=>{const {setCfg}=await import("./js/sync.js");await setCfg({target:50,gateDay:1})})()'); d.wait_for_timeout(300)
        d.evaluate('(async()=>{const H=(await import("./js/hub.js")).HUB;const {S}=await import("./js/sync.js");const day=H.today();const o={};Object.keys(S.roster).forEach(s=>{o["days/milk/"+day+"/"+s]={d:true,at:H.now(),by:"s"}});await H.update(o)})()')
        d.wait_for_timeout(1500)
        tv.bring_to_front(); tv.reload(); tv.wait_for_timeout(3000)
        ok('전원 달성 → 문 열기 단추', tv.locator('#btnGate').is_visible()); ok('목표 달성 → 점등식 단추', tv.locator('#btnLight').is_visible())
        tv.click('#btnGate'); tv.wait_for_timeout(900); shot(tv, '25-tv-gate')
        for _ in range(3): tv.click('.cut-next'); tv.wait_for_timeout(400)
        talk_through(tv); tv.wait_for_timeout(400)
        ok('문이 열렸다고 저장', tv.evaluate('(async()=>{const {S}=await import("./js/sync.js");return !!S.cfg.gateOpen})()'))
        tv.click('#btnLight'); tv.wait_for_timeout(1500); shot(tv, '26-tv-light'); tv.locator('.over .btn').click(); tv.wait_for_timeout(600)
        for _ in range(2): tv.click('.cut-next'); tv.wait_for_timeout(400)
        talk_through(tv); tv.wait_for_timeout(600)
        ok('점등 저장', tv.evaluate('(async()=>{const {S}=await import("./js/sync.js");return !!S.cfg.lit})()')); shot(tv, '27-tv-after')

        print('⑧ 휴대폰 · 간단 보기')
        ph = page('index.html?demo=1&as=s07', 390, 844); ph.wait_for_timeout(1500)
        if ph.locator('#chOk').count(): ph.click('#chOk'); ph.wait_for_timeout(600)
        for _ in range(4):
            if ph.locator('.cut-next').count(): ph.click('.cut-next'); ph.wait_for_timeout(300)
        ph.wait_for_timeout(600); shot(ph, '28-phone-map')
        if ph.evaluate('document.body.dataset.view') == 'map': ph.locator('.mnode.can').click()      # 마지막에 보던 화면을 기억한다(앞 시험이 마을에서 끝났으면 바로 마을)
        ph.wait_for_timeout(2500)
        for _ in range(8):
            if ph.locator('.sheet [data-close]').count(): ph.locator('.sheet [data-close]').first.click(); ph.wait_for_timeout(300)
            if ph.locator('.cut-next').count(): ph.click('.cut-next'); ph.wait_for_timeout(300)
            talk_through(ph); ph.wait_for_timeout(300)
        shot(ph, '29-phone-town')
        ph.click('#btnMenu'); ph.wait_for_timeout(300); shot(ph, '30-phone-menu'); ph.click('#mSimple'); ph.wait_for_timeout(700)
        ok('간단 보기', ph.evaluate('document.body.dataset.view') == 'list' and ph.locator('.p-row').count() >= 6); shot(ph, '31-phone-list')
        ph.locator('.p-row[data-k="lantern"]').click(); ph.wait_for_timeout(300); talk_through(ph); ph.wait_for_timeout(400); shot(ph, '32-phone-gauge')
        over = ph.evaluate('[...document.querySelectorAll("#top *, .sheet *")].filter(e => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === "visible" && e.clientWidth > 0).length')
        ok('휴대폰에서 글자가 칸 밖으로 안 나간다', over == 0)
    print('⑨ 진짜 연결 코드로(가짜 SDK): 체크보드 로그인 · 비밀번호 · MKL 적립 · 교사 비밀번호')
    CC = os.environ.get('CC_DIR') or os.path.join(ROOT, '..', 'classcheck')
    ENG = os.environ.get('ENGINE_DIR') or next((x for x in [os.path.join(ROOT, '..', 'wonri-engine'), os.path.join(ROOT, '..', 'isbg9493-pixel', 'wonri-engine')] if os.path.isdir(x)), '')
    if not (os.path.isdir(CC) and ENG):
        print('  (건너뜀: 옆에 classcheck · wonri-engine 저장소가 없음)')
    else:
        rc = br.new_context(viewport={'width': 1180, 'height': 820})
        # 진짜 모드는 진짜 시계를 쓴다 → 주말·공휴일에 돌려도 퀘스트 쓰기까지 보도록 시계를 다음 평일로 민다
        import datetime
        day, shift = datetime.date.today(), 0
        while day.weekday() >= 5 or (day.month, day.day) in ((12, 25), (1, 1), (3, 1), (5, 5), (6, 6), (8, 15), (10, 3), (10, 9)): day += datetime.timedelta(days=1); shift += 1
        rc.add_init_script('window.__LT_AUTO = true; window.__LT_LOCK = true; try { localStorage.setItem("lt_mute", "true"); } catch (e) {} (() => { const n = Date.now.bind(Date), off = %d * 86400e3; Date.now = () => n() + off; })();' % shift)
        rc.route('**/cdn.jsdelivr.net/**', lambda r: r.abort())
        # SDK 주소만 가짜(tools/fakesdk/, 같은 주소라 모듈 import 가 된다)로 바꾼 config.js 를 준다 — hub.js·bank-client.js 는 진짜 그대로
        cfg_js = open(os.path.join(ROOT, 'js', 'config.js'), encoding='utf-8').read().replace("'https://www.gstatic.com/firebasejs/10.12.2/'", "'" + URL + "tools/fakesdk/'")
        assert 'tools/fakesdk/' in cfg_js
        rc.route('**/js/config.js', lambda r: r.fulfill(content_type='text/javascript', body=cfg_js))
        rc.route('**/wonri-engine/v1/bank-client.js', lambda r: r.fulfill(content_type='text/javascript', body=open(os.path.join(ENG, 'v1', 'bank-client.js'), encoding='utf-8').read()))
        rc.route('**/classcheck/js/common.js', lambda r: r.fulfill(content_type='text/javascript', body=open(os.path.join(CC, 'js', 'common.js'), encoding='utf-8').read()))
        def rpage(url):
            pg = rc.new_page(); pg.on('pageerror', lambda e: errs.append('PAGEERR(real) ' + url + ' ' + str(e)))
            pg.on('console', lambda m: errs.append('CONSOLE(real) ' + m.text) if m.type == 'error' and 'ERR_FAILED' not in m.text and '404' not in m.text else None)
            pg.goto(URL + url); pg.wait_for_timeout(1200); return pg
        z = rpage('tools/fakesdk/firebase-app.js')      # 같은 주소에서 저장소를 미리 채운다
        z.evaluate("""(async () => {
          const M = await import('/js/demo-db.js'), C = await import('/js/calc.js'), S = await import('/stages/index.js'); await import('/vendor/cc-common.js');
          const DB = M.createDemoDB(); DB.reset(); await new Promise((r) => setTimeout(r, 80));
          const st = S.stageOf('s01'), q = {}; Object.keys(st.quests).forEach((k, i) => { const x = st.quests[k]; if (x.kind !== 'duty') q[k] = { day: x.day, npc: x.npc, kind: x.kind, title: x.title, on: true, order: i }; });
          let d = C.ymd(Date.now()); while (offDay(d, {})) d = C.addDays(d, -1);     // 시계는 진짜 → 지난 등교일부터 넉넉히 20일
          await DB.update({ 'secret/pin': 'tpw99', 'pins/s03': '2580', 'pinset/s03': true, 'bank/apps/lantern/on': true,
            'lantern/cfg': { season: 'S2026', stage: 's01', mode: 'test', start: C.addDays(d, -3), days: 20, ext: 0, target: 300, cap: { duty: 3, wis: 2, heart: 1 }, gateDay: 4, open: true, vote: true }, 'lantern/quests': q });
        })()"""); z.wait_for_timeout(300)
        r = rpage('index.html'); r.wait_for_timeout(800)
        ok('진짜 모드: 이름 고르기 화면(명단 18명)', r.locator('.name-btn').count() == 18); shot(r, '33-real-login')
        r.locator('.name-btn[data-s="s03"]').click(); r.wait_for_timeout(500)
        ok('비밀번호 판', r.locator('.pin-key').count() == 11 and '숫자 4개를 눌러요' in T(r, '#pinMsg')); shot(r, '34-real-pin')
        for k in '1111': r.locator('.pin-key[data-k="' + k + '"]').click()
        r.wait_for_timeout(700); ok('틀린 비밀번호는 거절', '달라요' in T(r, '#pinMsg'))
        for k in '2580': r.locator('.pin-key[data-k="' + k + '"]').click()
        r.wait_for_timeout(2200)
        ok('맞으면 들어간다(모습 고르기)', r.locator('#chOk').count() == 1)
        r.click('#chOk'); r.wait_for_timeout(600)
        for _ in range(4):
            if r.locator('.cut-next').count(): r.click('.cut-next'); r.wait_for_timeout(300)
        r.wait_for_timeout(600)
        live = r.evaluate('(async()=>{const C=await import("./js/calc.js");return C.dayInfo(__A.cfg,__A.meta,C.ymd(Date.now()),{offDay}).live})()')
        r.click('#btnTodo'); r.wait_for_timeout(300); r.locator('.q-card[data-q="d1_tag"]').click(); r.wait_for_timeout(300); talk_through(r); r.wait_for_timeout(300)
        if live:
            r.fill('#fT', '나는 약속을 잘 지키는 길잡이예요.'); r.click('#fOk'); r.wait_for_timeout(1500); talk_through(r)
            ok('퀘스트 완수 → 체크보드 MKL 장부에 +1(app lantern)', r.evaluate('(async()=>{const M=await import("/js/demo-db.js");const DB=M.createDemoDB();const L=Object.values(DB.peek("bank/ledger/s03")||{});return L.length===1&&L[0].app==="lantern"&&L[0].amt===1&&L[0].ref==="lantern:d1_tag"})()'))
        else:
            print('  (오늘은 쉬는 날이라 퀘스트 쓰기 대신 안내만 확인)'); ok('쉬는 날에는 퀘스트를 못 한다', r.locator('#fOk').count() == 0)
        r2 = rpage('index.html'); r2.wait_for_timeout(600)
        ok('다른 기기(새 탭)는 다시 이름부터', r2.locator('.name-btn').count() == 18)
        r.reload(); r.wait_for_timeout(2200); ok('같은 기기는 비밀번호 없이 이어진다', r.locator('.name-btn').count() == 0 and not r.evaluate('document.getElementById("main").hidden'))
        tt = rpage('teacher.html'); tt.wait_for_timeout(500)
        ok('교사 화면: 비밀번호를 묻는다', tt.locator('#pw').count() == 1)
        tt.fill('#pw', 'nope'); tt.click('#pwOk'); tt.wait_for_timeout(500); ok('틀리면 거절', tt.locator('.f-err').is_visible())
        tt.fill('#pw', 'tpw99'); tt.click('#pwOk'); tt.wait_for_timeout(1800)
        ok('맞으면 현황이 보인다', tt.locator('tbody tr').count() == 18 or '시작' in T(tt, '#app')); shot(tt, '35-real-teacher')
    br.close()

print('\n'.join(errs[:20]))
ok('화면 오류 없음', not errs)
print('\n모두 통과' if not fails else '\n실패 %d개: %s' % (len(fails), ' / '.join(fails)))
sys.exit(1 if fails else 0)
