// 通过 Electron 运行。只使用临时目录中的模拟任务。
const { app, dialog } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { setTimeout: wait } = require('node:timers/promises');

const dir = fs.mkdtempSync(path.join(tmpdir(), 'todo-window-'));
app.setPath('userData', dir);
app.setPath('sessionData', dir);
const file = path.join(dir, 'data', 'tasks.json');
fs.mkdirSync(path.dirname(file));
fs.writeFileSync(file, '[]');
const source = process.argv[2] || path.resolve(__dirname, '../out/main/index.js');
const fail = error => {
  console.error(error);
  app.exit(1);
};
dialog.showErrorBox = (_, message) => fail(message);
setTimeout(() => fail('窗口测试超时'), 15000);
app.once('browser-window-created', (_, win) => {
  win.hide();
  win.show = () => {};
  win.webContents.setBackgroundThrottling(false);
  win.webContents.once('did-finish-load', async () => {
    try {
      const run = code => win.webContents.executeJavaScript(code);
      const expand = async () => {
        await run(`for(const type of ['mousedown','mouseup']) {
          document.querySelector('.bubble').dispatchEvent(new MouseEvent(type,{bubbles:true,screenX:400,screenY:400}))
        }`);
        await wait(200);
        assert.equal(win.getBounds().width, 320);
      };
      await wait(200);
      const original = win.getBounds();
      await expand();
      await run(`{
        const title = document.querySelector('.task-input');
        title.value = '模拟草稿';
        title.dispatchEvent(new Event('input'));
        const date = document.querySelector('.native-date-input');
        date.value = '2030-01-01';
        date.dispatchEvent(new Event('input'));
        document.querySelector('.input-area .picker').click();
      }`);
      await run("document.querySelector('.color-option').click()");
      await run("document.querySelector('.task-panel').dispatchEvent(new PointerEvent('pointerleave'))");
      await wait(3250);
      assert.deepEqual(win.getBounds(), original);
      await expand();
      const draft = () => run(`[document.querySelector('.task-input').value,
        document.querySelector('.native-date-input').value,
        document.querySelector('.input-area .picker').style.backgroundColor]`);
      assert.deepEqual(await draft(), ['模拟草稿','2030-01-01','rgb(255, 59, 48)']);
      await run("document.querySelector('.close-btn').click()");
      await wait(100);
      await expand();
      assert.deepEqual(await draft(), ['模拟草稿','2030-01-01','rgb(255, 59, 48)']);
      assert.equal(fs.readFileSync(file, 'utf8'), '[]');
      await run(`for(let i=0;i<2;i++) document.querySelector('.task-input').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))`);
      await wait(80);
      assert.deepEqual(await draft(), ['', '', '']);
      assert.equal(await run("document.querySelectorAll('.task-item').length"), 1);
      assert.equal(fs.readFileSync(file, 'utf8'), '[]');
      app.once('will-quit', () => {
        const tasks = JSON.parse(fs.readFileSync(file, 'utf8'));
        assert.equal(tasks.length, 1);
        assert.equal(tasks[0].title, '模拟草稿');
        assert.equal(tasks[0].dueDate, '2030-01-01');
        assert.equal(tasks[0].categoryColor, '#FF3B30');
        console.log('通过：自动和手动收起、位置恢复、草稿保留、重复提交保护、退出保存');
      });
      app.quit();
    } catch (error) {
      fail(error);
    }
  });
});
require(source);
