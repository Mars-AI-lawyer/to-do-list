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
      const create = title => run(`(async () => {
        const input = document.querySelector('.task-input');
        input.value = ${JSON.stringify(title)};
        input.dispatchEvent(new Event('input'));
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await new Promise(resolve => setTimeout(resolve, 80));
      })()`);
      const titles = () => run("Array.from(document.querySelectorAll('.task-title'), el => el.textContent.trim())");
      const dragAfter = (from, to) => run(`{
        const rows = document.querySelectorAll('.task-item');
        const dataTransfer = new DataTransfer();
        const rect = rows[${to}].getBoundingClientRect();
        const options = { bubbles: true, cancelable: true, dataTransfer, clientY: rect.bottom - 1 };
        rows[${from}].dispatchEvent(new DragEvent('dragstart', options));
        rows[${to}].dispatchEvent(new DragEvent('dragover', options));
        rows[${to}].dispatchEvent(new DragEvent('drop', options));
        rows[${from}].dispatchEvent(new DragEvent('dragend', options));
      }`);
      await create('模拟任务二');
      await dragAfter(0, 1);
      await wait(80);
      assert.deepEqual(await titles(), ['模拟草稿', '模拟任务二']);
      await create('模拟任务三');
      assert.deepEqual(await titles(), ['模拟任务三', '模拟草稿', '模拟任务二']);
      await run("document.querySelector('.task-item [title=置顶]').click()");
      await wait(80);
      await dragAfter(0, 2);
      await wait(80);
      assert.deepEqual(await titles(), ['模拟任务三', '模拟草稿', '模拟任务二']);
      app.once('will-quit', () => {
        const tasks = JSON.parse(fs.readFileSync(file, 'utf8'));
        assert.equal(tasks.length, 3);
        const draftTask = tasks.find(task => task.title === '模拟草稿');
        assert.equal(draftTask.dueDate, '2030-01-01');
        assert.equal(draftTask.categoryColor, '#FF3B30');
        assert.equal(tasks.find(task => task.title === '模拟任务三').pinned, true);
        assert.ok(draftTask.sortOrder > tasks.find(task => task.title === '模拟任务二').sortOrder);
        console.log('通过：面板收起、草稿保留、重复提交保护、拖拽排序、置顶边界和退出保存');
      });
      app.quit();
    } catch (error) {
      fail(error);
    }
  });
});
require(source);
