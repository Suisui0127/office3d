const iframe = document.getElementById('office');
const results = document.getElementById('results');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function print(message) {
    results.append(document.createTextNode(message + '\n'));
}

function assert(condition, message) {
    if (!condition) throw new Error(message);
    print('PASS ' + message);
}

async function until(predicate, description, timeout = 28000) {
    const deadline = performance.now() + timeout;
    while (performance.now() < deadline) {
        const outcome = predicate();
        if (outcome) return outcome;
        await sleep(110);
    }
    throw new Error('等待逾時 ' + description);
}

async function check() {
    await until(() => iframe.contentWindow.officeReady, 'WebGL 啟動');
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument;
    const get = id => doc.getElementById(id);
    const status = () => get('status').textContent;
    const state = () => win.officeCheck();
    const press = async (key, reached) => {
        doc.body.dispatchEvent(new win.KeyboardEvent('keydown', {key, bubbles:true}));
        try { await until(reached, key + " movement"); } finally {
        doc.body.dispatchEvent(new win.KeyboardEvent('keyup', {key, bubbles:true}));
        }
    };

    assert(doc.querySelector('canvas:not(#map)') && get('boot').hidden, 'WebGL 畫布與全景');
    const loaded = await until(() => {
        const current = state();
        return current.modelsSettled && current.render.triangles && current;
    }, 'GLB 載入', 60000);
    assert(Object.keys(loaded.assets).length === 18 && Object.values(loaded.assets).every(source => source === 'local'), '18 款本機 GLB 已解碼');
    const placements = Object.values(loaded.placements);
    assert(placements.length === 76 && loaded.placements.center_island_01.seats === 4, '家具載入及雙桌四席造景交流島');
    const workstation = placements.filter(entry => entry.expectedScreens > 0);
    const screenCount = workstation.reduce((count, entry) => count + entry.screens, 0);
    assert(screenCount === 33 && workstation.every(entry => entry.screens === entry.expectedScreens), '18 桌共 33 個螢幕材質，已套用 ' + screenCount + ' 個');
    assert(loaded.screenUV.length >= 1 && loaded.screenUV.every(({range:[u0,v0,u1,v1]}) => u1-u0 > .8 && v1-v0 > .8), '螢幕模型具備完整 UV 範圍');
    print('全景三角面數 ' + loaded.render.triangles.toLocaleString());
    assert(loaded.routes.every(route => route.reachable) && loaded.restroomStalls.every(stall => stall.reachable), '九間房、中央交流島與三個廁間可達');

    get('walk').click();
    const start = state().player;
    await press('s', () => state().player[2] >= 7.74);
    const edge = state();
    assert(edge.mode === 'walk' && edge.player[2] > start[2] + .25 && edge.player[2] <= 7.791 && edge.spawnClear, 'S 鍵行走與外牆碰撞');
    await press('w', () => state().player[2] < edge.player[2] - .25);
    assert(state().player[2] < edge.player[2] - .25, 'W 鍵可離開外牆');

    get('night').click();
    assert(state().isNight && get('night').textContent === '切換日景', '夜景切換');
    get('night').click();
    assert(!state().isNight, '返回日景');
    get('overview').click();
    assert(state().mode === 'overview' && get('overview').classList.contains('active'), '返回全景');

    const map = get('map');
    const rect = map.getBoundingClientRect();
    map.dispatchEvent(new win.MouseEvent('click', {
        clientX: rect.left + rect.width * 15.71 / 24,
        clientY: rect.top + rect.height * 13.1 / 16,
        bubbles: true
    }));
    assert(get('dest').value === 'women' && status() === '前往 女廁…', '小地圖點選女廁');
    await until(() => status() === '已抵達 女廁', '小地圖引導至女廁');
    assert(state().spawnClear, '實際走入女廁');

    const visited = [];
    let lastStatus = status();
    const observer = new win.MutationObserver(() => {
        const current = status();
        if (current !== lastStatus && current.startsWith('已抵達 ')) {
            const room = current.slice(4);
            visited.push(room);
            print('已抵達 ' + room);
        }
        lastStatus = current;
    });
    observer.observe(get('status'), { childList:true });
    try {
        get('tour').click();
        await until(() => visited.length === 10, '完整自動導覽', 190000);
    } finally {
        observer.disconnect();
    }
    assert(visited.join('/') === '大廳/中央交流島/會議室/設計師辦公室/行銷辦公室/總裁辦公室/數據分析研究室/女廁/男廁/遊戲室', '完整導覽依序抵達十個停靠點');
    get('tour').click();
    get('stop').click();
    assert(status() === '已停止自動導覽', '可停止導覽');
    get('overview').click();
    print('完成');
}
check().catch(error => print('FAIL ' + error.message));

