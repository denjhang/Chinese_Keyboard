// LCEDA / EasyEDA Standard 6.5.61. Run in Advanced > Extensions > Run Script.
// Adds one session-only toolbar button. No design writes or external services.
(function (api, $) {
  'use strict';
  const id = 'keyboard-export-three';
  const existing = $('#' + id);
  if (existing.length) return;
  const button = api('createToolbarButton', {
    text: '导出三件', title: '当前原理图全部子页 · JSON + Protel + PDF', fordoctype: 'sch'
  });
  if (!button || !button.length) throw Error('无法创建标准版工具栏按钮');
  button.attr('id', id);
  let busy = false;

  function requireState(ok, reason) {
    if (!ok) throw Error(reason);
  }
  function currentSheet() {
    const src = api('getSource', {type: 'json'});
    requireState(src && src.head && String(src.head.docType) === '1' && src.head.uuid,
                 '请先保存并打开一张原理图');
    return src.head.uuid;
  }
  function waitFor(read, message) {
    const end = Date.now() + 30000;
    return new Promise((resolve, reject) => {
      function poll() {
        try {
          const result = read();
          if (result) return resolve(result);
          if (Date.now() >= end) return reject(Error(message));
          setTimeout(poll, 100);
        } catch (err) { reject(err); }
      }
      poll();
    });
  }
  function pressFirst(dialog) {
    const action = dialog.dialog('getButton', 0);
    requireState(action.length === 1 && action.is(':visible') && !action.hasClass('l-btn-disabled'),
                 '导出操作不可用，请核对窗口');
    action.trigger('click');
  }
  async function exportSet() {
    const sheet = currentSheet();
    const net = $('#dlgNetlist');
    const pdf = $('#dlgExport');
    const same = () => requireState(currentSheet() === sheet, '活动图纸已变化，停止导出');
    const run = cmd => api('doCommand', {cmd});
    requireState(net.length === 1 && pdf.length === 1 && !net.is(':visible') && !pdf.is(':visible'),
                 '请先关闭导出及网表窗口');
    const project = JSON.parse(api('getActiveProjectSchCompressStr', {uuid: true}));
    const sheets = project.schematics || [];
    requireState(sheets.length && sheets.some(row => row.uuid === sheet) &&
                 sheets.every(row => row.uuid && row.dataStr), '请等待工程全部子页加载完成');

    run('export_easyEDA');
    run('Netlist(protelPrj)');
    await waitFor(() => net.is(':visible') && /^\s*\[/.test(net.find('textarea').val()),
                  '未生成 Protel 网表，请检查冲突提示');
    same();
    pressFirst(net);
    if (net.is(':visible')) net.dialog('close');
    await waitFor(() => !net.is(':visible'), '网表窗口没有关闭');
    same();
    run('export(filePdf)');
    await waitFor(() => pdf.is(':visible') && $('#exportOption').val() === 'filePdf',
                  '没有打开原生 PDF 对话框');
    same();
    const rows = $('#exportSchTable tr > td > input[type="checkbox"]');
    const ids = rows.map(function () { return this.value; }).get();
    requireState(ids.length === sheets.length && sheets.every((row, i) => row.uuid === ids[i]),
                 'PDF 子页与工程页序不一致，请人工核对');
    const local = $('#dlgExport-SchExportMethod-local');
    const merged = $('#dlgExport-SchOptions-merged');
    requireState(local.length === 1 && merged.length === 1 && !local.is(':disabled') &&
                 !merged.is(':disabled') && !rows.is(':disabled'), '本地合并导出不可用');
    local.prop('checked', true);
    merged.prop('checked', true);
    rows.prop('checked', true);
    $('#penWidthIncrease').val('0');
    requireState(local.is(':checked') && merged.is(':checked') &&
                 rows.filter(':checked').length === sheets.length && $('#penWidthIncrease').val() === '0',
                 '请核对本地引擎、线宽和页数');
    pressFirst(pdf);
  }
  button.on('click', async function (event) {
    event.preventDefault();
    if (busy) return;
    busy = true;
    try {
      await exportSet();
    } catch (err) {
      $.messager.error('导出中止，已下载的文件会保留。' + err.message);
    } finally {
      busy = false;
    }
  });
})(api, $);
