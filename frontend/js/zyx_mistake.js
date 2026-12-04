/*
姓名：赵雨欣 | 学号：24001011029 | 时间：2026-11-26 | 大模型：Tencent Hunyuan Hy

【文件职责】
  AI 错题整理复盘助手前端：提交题干+错解、渲染四块结构化结果、追问、示例填入、控制台打印。

【核心思路】
  - 首轮请求带 subject / question / wrongAnswer，后端拼成结构化 user 消息；
  - 拿到结果后，把四块内容拼成一段文本 push 进 messages，作为 assistant 上下文；
  - 追问只发 messages，后端注入的人设不变，模型始终围绕这道错题回答。
*/
'use strict';

(function zyx_initMistakeAssistant() {
  const zyx_status = document.getElementById('zyx_mistake_status');
  const zyx_model = document.getElementById('zyx_mistake_model');
  const zyx_subject = document.getElementById('zyx_mistake_subject');
  const zyx_question = document.getElementById('zyx_mistake_question');
  const zyx_wrong = document.getElementById('zyx_mistake_wrong');
  const zyx_submit = document.getElementById('zyx_mistake_submit');
  const zyx_clear = document.getElementById('zyx_mistake_clear');
  const zyx_followInput = document.getElementById('zyx_mistake_follow_input');
  const zyx_followSend = document.getElementById('zyx_mistake_follow_send');
  const zyx_textPanel = document.getElementById('zyx_mistake_text_panel');
  const zyx_videoPanel = document.getElementById('zyx_mistake_video_panel');
  const zyx_examplesBox = document.getElementById('zyx_mistake_examples');
  const zyx_videoMeta = document.getElementById('zyx_mistake_video_meta');
  const zyx_questionOut = document.getElementById('zyx_mistake_question_out');
  const zyx_timeOut = document.getElementById('zyx_mistake_time_out');
  const zyx_subtitleText = document.getElementById('zyx_mistake_subtitle_text');
  const zyx_subtitleFile = document.getElementById('zyx_mistake_subtitle_file');
  const zyx_videoInfo = document.getElementById('zyx_mistake_video_info');

  const zyx_boxes = {
    knowledge: document.getElementById('zyx_mistake_knowledge'),
    cause: document.getElementById('zyx_mistake_cause'),
    solution: document.getElementById('zyx_mistake_solution'),
    reminder: document.getElementById('zyx_mistake_reminder')
  };

  if (!zyx_submit || !zyx_boxes.knowledge) {
    return;
  }

  // 多轮对话历史：模型本身不记事，每轮把完整 messages 发过去
  let zyx_messages = [];
  let zyx_busy = false;

  const zyx_examples = {
    math: {
      subject: '数学',
      question: '已知函数 f(x)=x²-2x，求 f(x) 在区间 [0,3] 上的最小值。',
      wrong: '我把区间端点 x=0 代入得 f(0)=0，所以最小值是 0。'
    },
    english: {
      subject: '英语',
      question: 'By the time I arrived, the film ______ (start). 用所给动词的正确形式填空。',
      wrong: '我填了 start，因为觉得是一般过去时。'
    },
    cs: {
      subject: '计算机',
      question: '分析以下代码的时间复杂度：for(i=1;i<n;i*=2){ for(j=0;j<n;j++){ sum++; } }',
      wrong: '我算成 O(n²)，因为有两层循环。'
    }
  };

  function zyx_setStatus(zyx_text, zyx_type) {
    zyx_status.textContent = zyx_text;
    zyx_status.className = `zyx_chat_status zyx_chat_status--${zyx_type || 'info'}`;
  }

  /** 把后端返回的四块结果渲染到对应卡片 */
  function zyx_renderResult(zyx_data) {
    const zyx_fields = ['knowledge', 'cause', 'solution', 'reminder'];
    zyx_fields.forEach(function zyx_fillOne(zyx_key) {
      const zyx_box = zyx_boxes[zyx_key];
      const zyx_value = zyx_data[`zyx_${zyx_key}`];
      zyx_box.textContent = zyx_value || '暂无';
      zyx_box.classList.remove('zyx_mistake_empty');
    });
  }

  /** 把四块结果拼成一段文本，作为 assistant 回复存入多轮历史 */
  function zyx_appendAssistant(zyx_data) {
    zyx_messages.push({
      role: 'assistant',
      content: `【知识点】${zyx_data.zyx_knowledge || ''}\n【错因】${zyx_data.zyx_cause || ''}\n【正确思路】${zyx_data.zyx_solution || ''}\n【提醒】${zyx_data.zyx_reminder || ''}`
    });
  }

  /**
   * 统一的请求函数
   * zyx_payload：首轮带表单字段，追问带 messages
   */
  async function zyx_request(zyx_payload, zyx_loadingText) {
    if (zyx_busy) {
      return;
    }
    zyx_busy = true;
    zyx_setStatus(zyx_loadingText || 'AI 正在复盘…', 'loading');
    try {
      const zyx_response = await fetch('/api/mistake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(zyx_payload)
      });
      const zyx_result = await zyx_response.json();
      // 按项目约定：服务器返回的数据和错误信息输出到浏览器控制台
      console.log('[zyx][mistake] 接收自后端的数据：', zyx_result);

      if (zyx_result.code === 0) {
        zyx_renderResult(zyx_result.data);
        zyx_appendAssistant(zyx_result.data);
        zyx_model.textContent = zyx_result.data.zyx_model || '未知模型';
        zyx_setStatus('复盘完成', 'success');
      } else {
        console.error('[zyx][mistake] 后端返回错误：', zyx_result.msg);
        zyx_setStatus(zyx_result.msg || '复盘失败', 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx][mistake] 请求异常：', zyx_error);
      zyx_setStatus(/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
        ? '无法连接后端服务，请检查 8029 端口'
        : '请求失败，请刷新页面或稍后重试', 'error');
    } finally {
      zyx_busy = false;
    }
  }

  // --- 首轮：提交题干 + 错解 ---
  zyx_submit.addEventListener('click', function zyx_onSubmit() {
    const zyx_questionText = zyx_question.value.trim();
    const zyx_wrongText = zyx_wrong.value.trim();
    if (!zyx_questionText || !zyx_wrongText) {
      zyx_setStatus('请填写题干和错误解答', 'error');
      return;
    }
    zyx_messages = [];
    zyx_messages.push({
      role: 'user',
      content: `【科目】${zyx_subject.value}\n【题目题干】\n${zyx_questionText}\n\n【我的错误解答】\n${zyx_wrongText}`
    });
    console.log('[zyx][mistake] 发送给后端的数据：', zyx_messages);
    zyx_request({
      subject: zyx_subject.value,
      question: zyx_questionText,
      wrongAnswer: zyx_wrongText
    }, 'AI 正在逐项分析…');
  });

  // --- 追问：只发 messages ---
  zyx_followSend.addEventListener('click', function zyx_onFollow() {
    const zyx_followText = zyx_followInput.value.trim();
    if (!zyx_followText) {
      zyx_setStatus('请输入追问内容', 'error');
      return;
    }
    if (zyx_messages.length === 0) {
      zyx_setStatus('请先提交一道错题', 'error');
      return;
    }
    zyx_messages.push({ role: 'user', content: zyx_followText });
    console.log('[zyx][mistake] 追问发送给后端的数据：', zyx_messages);
    zyx_followInput.value = '';
    zyx_request({ messages: zyx_messages }, 'AI 正在回答追问…');
  });

  // --- 示例填入 ---
  document.querySelectorAll('.zyx_mistake_example').forEach(function zyx_bindExample(zyx_btn) {
    zyx_btn.addEventListener('click', function zyx_onExample() {
      const zyx_item = zyx_examples[zyx_btn.dataset.zyxExample];
      if (!zyx_item) {
        return;
      }
      zyx_subject.value = zyx_item.subject;
      zyx_question.value = zyx_item.question;
      zyx_wrong.value = zyx_item.wrong;
      zyx_setStatus('示例已填入，点「开始复盘」试试', 'info');
    });
  });

  // --- 清空 ---
  zyx_clear.addEventListener('click', function zyx_onClear() {
    zyx_question.value = '';
    zyx_wrong.value = '';
    zyx_followInput.value = '';
    zyx_messages = [];
    Object.keys(zyx_boxes).forEach(function zyx_resetOne(zyx_key) {
      const zyx_placeholders = {
        knowledge: '提交错题后，这里显示考查的核心概念',
        cause: '这里指出错在哪一步、为什么错',
        solution: '这里给出分步的正确解法',
        reminder: '这里总结易混点与举一反三提示'
      };
      zyx_boxes[zyx_key].textContent = zyx_placeholders[zyx_key];
      zyx_boxes[zyx_key].classList.add('zyx_mistake_empty');
    });
    zyx_videoMeta.classList.add('zyx_mistake_hidden');
    zyx_subtitleText.value = '';
    zyx_videoInfo.textContent = '';
    zyx_setStatus('已清空，就绪', 'info');
  });

  // ===== 视频分析模式 =====
  // 一段"二次函数错题讲解"示例字幕（SRT 格式），开箱即可演示视频错题分析
  const zyx_demoSubtitle = [
    '1',
    '00:00:01,000 --> 00:00:09,000',
    '同学们看这道题：已知函数 f(x)=x²-2x，求它在区间 [0,3] 上的最小值。',
    '',
    '2',
    '00:00:09,000 --> 00:00:20,000',
    '很多同学一上来就把 x=0 代进去，得到 f(0)=0，就认为最小值是 0，这里就掉坑里了。',
    '',
    '3',
    '00:00:20,000 --> 00:00:34,000',
    '二次函数的最值不一定在端点取到，要先看对称轴。配方得 f(x)=(x-1)²-1，对称轴 x=1。',
    '',
    '4',
    '00:00:34,000 --> 00:00:46,000',
    'x=1 正好落在区间 [0,3] 里，开口向上，所以顶点就是最小值，f(1)=-1，不是刚才的 0。',
    '',
    '5',
    '00:00:46,000 --> 00:00:58,000',
    '再验证一下端点：f(0)=0，f(3)=3，都比 -1 大。所以这类题记住：先找对称轴，别直接代端点。'
  ].join('\n');

  // 模式切换
  document.querySelectorAll('.zyx_mistake_tab').forEach(function zyx_bindTab(zyx_tab) {
    zyx_tab.addEventListener('click', function zyx_onTab() {
      const zyx_mode = zyx_tab.dataset.zyxMode;
      document.querySelectorAll('.zyx_mistake_tab').forEach(function zyx_sync(zyx_other) {
        zyx_other.classList.toggle('zyx_mistake_tab--active', zyx_other === zyx_tab);
      });
      zyx_textPanel.classList.toggle('zyx_mistake_hidden', zyx_mode !== 'text');
      zyx_examplesBox.classList.toggle('zyx_mistake_hidden', zyx_mode !== 'text');
      zyx_videoPanel.classList.toggle('zyx_mistake_hidden', zyx_mode !== 'video');
      zyx_setStatus(zyx_mode === 'video' ? '视频分析模式：请先加载字幕' : '文字错题模式：就绪', 'info');
    });
  });

  // 上传字幕文件 → 读入文本域
  zyx_subtitleFile.addEventListener('change', async function zyx_onSubtitleFile() {
    if (!zyx_subtitleFile.files || !zyx_subtitleFile.files[0]) {
      return;
    }
    zyx_subtitleText.value = await zyx_subtitleFile.files[0].text();
    zyx_videoInfo.textContent = `已读取字幕文件：${zyx_subtitleFile.files[0].name}`;
    zyx_setStatus('字幕已就绪', 'success');
  });

  // 加载示例字幕
  document.getElementById('zyx_mistake_video_demo').addEventListener('click', function zyx_onDemo() {
    zyx_subtitleText.value = zyx_demoSubtitle;
    zyx_videoInfo.textContent = '示例字幕已加载：二次函数最值错题讲解（5 条）';
    zyx_setStatus('示例字幕已加载', 'success');
  });

  // 视频分析：请求 /api/mistake/video
  document.getElementById('zyx_mistake_video_submit').addEventListener('click', async function zyx_onVideoSubmit() {
    const zyx_raw = zyx_subtitleText.value.trim();
    if (!zyx_raw) {
      zyx_setStatus('请先上传或粘贴字幕', 'error');
      return;
    }
    if (zyx_busy) {
      return;
    }
    zyx_busy = true;
    zyx_setStatus('AI 正在从视频字幕还原错题…', 'loading');
    try {
      const zyx_response = await fetch('/api/mistake/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subtitle: zyx_raw })
      });
      const zyx_result = await zyx_response.json();
      console.log('[zyx][mistake-video] 接收自后端的数据：', zyx_result);
      if (zyx_result.code === 0) {
        const zyx_data = zyx_result.data;
        zyx_videoMeta.classList.remove('zyx_mistake_hidden');
        zyx_questionOut.textContent = zyx_data.zyx_question || '';
        zyx_timeOut.textContent = zyx_data.zyx_time || '00:00';
        zyx_renderResult(zyx_data);
        zyx_model.textContent = zyx_data.zyx_model || '未知模型';
        zyx_videoInfo.textContent = `依据 ${zyx_data.zyx_cueCount} 条字幕还原，题目时间点 ${zyx_data.zyx_time}`;
        zyx_setStatus('视频错题分析完成', 'success');
      } else {
        console.error('[zyx][mistake-video] 后端返回错误：', zyx_result.msg);
        zyx_setStatus(zyx_result.msg || '分析失败', 'error');
      }
    } catch (zyx_error) {
      console.error('[zyx][mistake-video] 请求异常：', zyx_error);
      zyx_setStatus('无法连接后端服务', 'error');
    } finally {
      zyx_busy = false;
    }
  });
})();
