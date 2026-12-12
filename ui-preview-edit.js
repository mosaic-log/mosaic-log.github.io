// 조각로그 UI · 미리보기 직접 편집·선택·드래그
// 생성 함수만 등록하며, 실행 상태와 기능 연결은 ui.js에서 구성한다.
'use strict';

{

  function legacyEmphasisRegex(){
    try {
      return new RegExp(String.raw`\*\*\*([^*\n]+?)\*\*\*|(?<!\*)\*([^*\n]+?)\*(?!\*)`, 'g');
    } catch(error){
      return /\*\*\*([^*\n]+?)\*\*\*|\*([^*\n]+?)\*(?!\*)/g;
    }
  }

  function outputRuleOccurrenceKey(item){
    return JSON.stringify([item.kind,item.ruleId,item.from,item.to,item.start,item.end,item.text]);
  }

  // 출력 DOM에만 얹는 글자 연결이다. 원본 HTML·복사·저장에는 이 표식을 넣지 않는다.
  function outputRuleBlockCharacters(block){
    let text = ''; const points = [];
    const visit = node => {
      if(node.nodeType === 3){
        for(let i=0;i<node.data.length;i++){ text += node.data[i]; points.push({node,offset:i}); }
      }else if(node.nodeType === 1){
        if(node.matches('[data-mosaic-speaker-label="true"], [data-mosaic-generated="true"]')) return;
        if(node.matches('[data-mosaic-parallel-translation-mode="stack"]')){ text += ' '; points.push(null); }
        if(node.tagName === 'BR'){ text += '\n'; points.push(null); }
          else node.childNodes.forEach(visit);
      }
    };
    visit(block);
    const start = text.length-text.trimStart().length, end = text.trimEnd().length;
    return {text:MosaicParser.normalizeQuotes(text.slice(start,end).replace(/\u00a0/g,' ')),points:points.slice(start,end)};
  }

  function previewBlockContextCurrent(ctx){
    return ctx && (ctx.sourceValue === undefined || (ctx.block.isConnected
      && ctx.ta.isConnected && ctx.ta.value === ctx.sourceValue));
  }

  function positionBlockToolbar(ctx, bar, isHeading){
    let bounds = ctx.block.getBoundingClientRect();
    if(isHeading){
      // 전체 너비의 문단 박스 대신 실제 소제목 글자 영역을 기준으로 배치한다.
      const range = document.createRange();
      range.selectNodeContents(ctx.block);
      const textRect = range.getBoundingClientRect();
      if(textRect.width && textRect.height) bounds = textRect;
    }
    bar.style.display = 'flex';
    const toolbarWidth = bar.offsetWidth || 100;
    const above = bounds.top - bar.offsetHeight - 8;
    // 소제목은 글자 중앙 위에, 이미지·구분선은 블록 중앙 위에 배치한다.
    const preferredLeft = bounds.left + bounds.width / 2 - toolbarWidth / 2;
    bar.style.left = Math.max(8, Math.min(window.innerWidth - toolbarWidth - 8, preferredLeft)) + 'px';
    bar.style.top = Math.max(8, Math.min(window.innerHeight - bar.offsetHeight - 8, above > 8 ? above : bounds.bottom + 8)) + 'px';
  }

  function editSeparatorText(text, raw, type, action){
    const lines = text.split('\n');
    if(lines[raw] === undefined) return null;
    const token = lines[raw].match(/^(\s*)\[(?:HR(?:[2-4])?|GAP)\](\s*)$/i);
    if(!token) return null;
    const variants = [
      { type:'hr', token:'[HR]', label:'구분선' },
      { type:'hr2', token:'[HR2]', label:'장면 전환' },
      { type:'hr3', token:'[HR3]', label:'호흡 구분' },
      { type:'hr4', token:'[HR4]', label:'여백' }
    ];
    const current = variants.findIndex(item => item.type === type);
    if(current < 0) return null;
    let message;
    if(String(action).startsWith('separator-')){
      const targetType = String(action).slice('separator-'.length);
      const next = variants.find(item => item.type === targetType);
      const legacyGap = /^\s*\[GAP\]\s*$/i.test(lines[raw]);
      if(!next || (next.type === variants[current].type && !(legacyGap && targetType === 'hr4'))) return null;
      lines[raw] = token[1] + next.token + token[2];
      message = legacyGap && targetType === 'hr4'
        ? '여백 문법을 [HR4]로 변경.'
        : `${variants[current].label}을 ${next.label}으로 변경.`;
    }else if(action === 'delete'){
      lines.splice(raw, 1);
      message = `${variants[current].label} 삭제.`;
      }else return null;
    return {
      text: lines.join('\n'),
      message
    };
  }

  function editHeadingLevelText(text, raw, action){
    const levelMatch = String(action).match(/^heading-([1-4])$/);
    if(!levelMatch) return null;
    const nextLevel = Number(levelMatch[1]);
    const lines = text.split('\n');
    if(lines[raw] === undefined) return null;
    // 정렬·일부 접기 표시는 그대로 두고 제목의 # 개수만 바꾼다.
    const token = lines[raw].match(/^(\s*(?:\[C\]\s*)?(?:>(?!>)\s*(?:\[C\]\s*)?)?(?:\[접기\s+)?)(#{1,4})(\s+)(.+?)(\s*)$/i);
    if(!token) return null;
    const currentLevel = token[2].length;
    if(currentLevel === nextLevel){
      lines[raw] = token[1] + token[4] + token[5];
      return { text:lines.join('\n'), message:'소제목 표시 해제.' };
    }
    lines[raw] = token[1] + '#'.repeat(nextLevel) + token[3] + token[4] + token[5];
    return {
      text:lines.join('\n'),
      message:`소제목 단계를 ${'#'.repeat(nextLevel)}로 변경.`
    };
  }

  function buildBodyImageLine(parsed, width, caption){
    const sizeMarker = width === 100 ? '' : ` @${width}`;
    const captionMarker = caption ? ` | ${caption}` : '';
    return `${parsed.leading}[IMG ${parsed.src}${sizeMarker}${captionMarker}]${parsed.trailing}`;
  }

  function clearCommentImageLine(lines, raw){
    lines[raw] = '';
    // 사진 줄에서 원래 끊겼던 연결 표시만 걷어내, 새 빈 줄이 여분의 <br>가 되지 않게 한다.
    if(raw > 0) lines[raw - 1] = lines[raw - 1].replace(/\[BR\](\s*)$/i, '$1');
  }

  // 선택 영역을 감싸고 있는 서식 태그(<strong>/<em>)를 블록 안에서 찾음
  function activeFormatEl(node, tagName, block){
    let element = node.nodeType === 3 ? node.parentElement : node;
    while(element && element !== block){
      if(element.tagName === tagName) return element;
      element = element.parentElement;
    }
    return null;
  }

  // 코멘트의 연속된 글줄은 하나의 <p>에서 줄바꿈하므로 같은 원문 범위와 연결한다.
  function commentDisplayEntries(ta){
    return MosaicRenderer.commentParagraphEntries(ta.value);
  }

  // 접기 안팎의 문단·이미지를 같은 원문 구조에 연결한다. 이미지 캡션은 별도 문단으로 세지 않는다.
  function commentRenderedEntries(ctx){
    const rendered = [];
    const visit = (entries, parent, nested) => {
      const blocks = Array.from(parent.children).filter(block => block.tagName !== 'SUMMARY');
      if(entries.length !== blocks.length) return false;
      for(let index = 0; index < entries.length; index++){
        const entry = entries[index], block = blocks[index];
        if(entry.children){
          if(block.tagName !== 'DETAILS') return false;
          rendered.push({entry:{raw:entry.raw, rawEnd:entry.raw, parts:[entry.title]}, block:block.firstElementChild, nested});
          if(!visit(entry.children, block, true)) return false;
        }else{
          rendered.push({entry, block, nested});
        }
      }
      return true;
    };
    return visit(commentDisplayEntries(ctx.ta), ctx.commentEl, false) ? rendered : null;
  }

  function previewCardBody(cardEl){
    if(!cardEl) return null;
    if(cardEl.tagName === 'DETAILS') return cardEl.querySelector(':scope > div');
    return cardEl.querySelector(':scope > div:not([data-mosaic-card-title="true"])');
  }

  // 미리보기에서 실제 본문 글자를 가진 최소 블록만 수집한다.
  // 바깥 카드·접기 컨테이너와 화자 이름표·꼬리말·장식은 원문 줄과 대응하지 않는다.
  function previewSourceBlocks(cardEl){
    const cardSummary = cardEl.tagName === 'DETAILS' && cardEl.firstElementChild
      && cardEl.firstElementChild.tagName === 'SUMMARY' ? cardEl.firstElementChild : null;
    return Array.from(cardEl.querySelectorAll('p, summary, div')).filter(element => {
      if(element === cardSummary) return false;
      if(element.matches('[data-mosaic-quote="true"]')) return true;
      if(element.closest('[data-mosaic-quote="true"]')) return false;
      if(element.matches('[data-mosaic-card-title="true"], [data-mosaic-speaker-label="true"], [data-mosaic-footer="true"], [data-mosaic-credit="true"], [data-mosaic-generated="true"]')) return false;
      if(element.closest('[data-mosaic-card-title="true"], [data-mosaic-speaker-label="true"], [data-mosaic-footer="true"], [data-mosaic-credit="true"], [data-mosaic-generated="true"]')) return false;
      if(element.tagName === 'DIV' && element.querySelector('p, summary, div')) return false;
      return element.textContent.trim() !== '';
    });
  }

  // 원문 연결을 확신할 수 없는 블록에는 쓰기 권한을 주지 않는다. 새 문법이나
  // 출력 변환이 문단 수·글자를 바꿔도 인접 원문을 덮어쓰는 폴백은 사용하지 않는다.
  function previewSourceMatches(block, entry){
    return entry && entry.editable
      && MosaicParser.normalizeQuotes(previewEditableText(block, true)) === entry.projection;
  }

  function previewEditableText(el, preserveLineBreaks, trim = true){
    const clone = el.cloneNode(true);
    clone.querySelectorAll('[data-mosaic-speaker-label="true"], [data-mosaic-generated="true"]')
      .forEach(node => node.remove());
    // 아래쓰기로 표시되는 병행 번역은 DOM상 인접 span이라 textContent에서 두 문장이
    // 붙어 버린다. 원문의 두 내용 사이 공백과 동일하게 한 칸을 보존한다.
    clone.querySelectorAll('[data-mosaic-parallel-translation-mode="stack"]')
      .forEach(node => node.before(document.createTextNode(' ')));
    if(preserveLineBreaks){
      clone.querySelectorAll('br').forEach(node => node.replaceWith(document.createTextNode('\n')));
      if(el.closest('[data-mosaic-comment-index]')) return clone.textContent.replace(/\u00a0/g, ' ');
      const text = clone.textContent
        .replace(/\u00a0/g, ' ')
        .replace(/[ \t]*\n[ \t]*/g, '\n');
      const keepsBlankLines = el.hasAttribute('data-mosaic-inline-comment') || el.hasAttribute('data-mosaic-quote');
      const result=keepsBlankLines ? text : text.replace(/\n{2,}/g, '\n');
      return trim ? result.trim() : result;
    }
    const result=clone.textContent.replace(/\u00a0/g, ' ').replace(/\s*\n\s*/g, ' ');
    return trim ? result.trim() : result;
  }

  // CSS 아래쓰기는 실제 줄바꿈이 아니므로 Range의 일반 글자 수와 다르다.
  // 편집 시작 때 병행 span의 경계를 같은 읽기 규칙으로 기록하고 저장 때 다시 잰다.
  // 이 정보는 미리보기 메모리에만 두며 원문·저장 자료·출력 HTML에는 넣지 않는다.
  function previewParallelEditSnapshot(el, nodes = null){
    const current=Array.from(el.querySelectorAll('[data-mosaic-parallel-translation]'));
    if(!nodes)nodes=current;
    else if(nodes.some(node=>!el.contains(node))){
      // insertText 붙여넣기는 오른쪽 서식 구획을 같은 속성의 새 노드로 만들 수 있다.
      // 개수·배치 방식과 남은 노드의 순서가 같을 때만 경계를 다시 연결한다.
      // 노드 참조가 바뀌었다고 전체 문자열 비교로 돌아가면 반복 문구가 반대쪽에 저장된다.
      if(current.length!==nodes.length || nodes.some((node,index)=>
      (el.contains(node) && node!==current[index])
          || node.dataset.mosaicParallelTranslationMode!==current[index].dataset.mosaicParallelTranslationMode))return null;
      nodes=current;
    }
    if(!nodes.length || nodes.some(node=>!el.contains(node)))return null;
    const full=previewEditableText(el,true,false),left=full.length-full.trimStart().length;
    const text=MosaicParser.normalizeQuotes(full.trim());
    const offset=(node,after)=>{
      const range=document.createRange();range.selectNodeContents(el);
      if(after)range.setEndAfter(node);else range.setEndBefore(node);
      const fragment=el.cloneNode(false);fragment.append(range.cloneContents());
      let previous=node.previousSibling;
      while(previous && !previous.textContent)previous=previous.previousSibling;
      const preceding=previous?.textContent || '';
      const gap=!after && node.dataset.mosaicParallelTranslationMode!=='stack'
        ? preceding.length-preceding.trimEnd().length : 0;
      return Math.max(0,Math.min(text.length,previewEditableText(fragment,true,false).length-left-gap));
    };
    return {text,anchors:nodes.map(node=>({node,start:offset(node,false),end:offset(node,true)}))};
  }

  function creditEditorInput(index, field){
    if(!Number.isInteger(index) || index < 0) return null;
    const row = document.querySelector(`#creditEditorList .creditEditorRow[data-credit-index="${index}"]`);
    if(!row) return null;
    const selector = field === 'label' ? '.creditLabelInput'
      : (field === 'url' ? '.creditUrlInput' : '.creditValueInput');
    return row.querySelector(selector);
  }

  function previewRangeText(range){
    const fragment = range.cloneContents();
    fragment.querySelectorAll('[data-mosaic-speaker-label="true"], [data-mosaic-generated="true"]')
      .forEach(node => node.remove());
    // 아래쓰기 번역은 DOM 글자가 붙어 있어도 원문에서는 공백으로 구분된다.
    fragment.querySelectorAll('[data-mosaic-parallel-translation-mode="stack"]')
      .forEach(node => node.before(document.createTextNode(' ')));
    return fragment.textContent.replace(/\u00a0/g, ' ');
  }

  // 브라우저가 contenteditable 내부에 자체 <b>/<i>를 넣더라도 DOM에만 남겨두지 않고
  // 반드시 대응하는 본문 원문 줄의 **...** / *...* 문법으로 변환한다.
  function togglePreviewFormatting(fmt, line, sourceRange, wrap){
    let nextLine = '';
    let removed = false;
    for(const match of MosaicParser.formatMatches(fmt, line)){
      const innerStart = match.index + wrap.length;
      const innerEnd = match.index + match[0].length - wrap.length;
      if(sourceRange.start >= innerStart && sourceRange.end <= innerEnd){
        nextLine = line.slice(0, match.index) + MosaicParser.formatMatchContent(fmt, match) + line.slice(match.index + match[0].length);
        removed = true;
        break;
      }
    }
    if(!nextLine){
      const selectedSource = line.slice(sourceRange.start, sourceRange.end);
      nextLine = line.slice(0, sourceRange.start) + wrap + selectedSource + wrap + line.slice(sourceRange.end);
    }
    return { nextLine, removed };
  }

  function wrapPreviewTextTokenAt(el, offset, token, key, label){
    if(offset < 0 || el.querySelector(`[data-preview-protected-token="${key}"]`)) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node;
    let consumed = 0;
    while((node = walker.nextNode())){
      const end = consumed + node.nodeValue.length;
      if(offset < consumed || offset >= end){
        consumed = end;
        continue;
      }
      const at = offset - consumed;
      if(node.nodeValue.slice(at, at + token.length) !== token) return;
      const before = node.nodeValue.slice(0, at);
      const after = node.nodeValue.slice(at + token.length);
      const divider = document.createElement('span');
      divider.dataset.previewProtectedToken = key;
      divider.setAttribute('contenteditable', 'false');
      divider.setAttribute('aria-label', label);
      divider.textContent = token;
      const fragment = document.createDocumentFragment();
      if(before) fragment.appendChild(document.createTextNode(before));
      fragment.appendChild(divider);
      if(after) fragment.appendChild(document.createTextNode(after));
      node.parentNode.replaceChild(fragment, node);
      return;
    }
  }

  function protectPreviewSubtitleDividers(el, keys){
    if(!el || !Array.isArray(keys) || !keys.length) return;
    let text = el.textContent;
    if(keys.includes('subtitle-couple-divider')){
      const token = MosaicState.normalizeSubtitleCoupleSeparator(document.getElementById('subtitleCoupleSeparator').value);
      const spacedAt = text.indexOf(` ${token} `);
      const offset = spacedAt >= 0 ? spacedAt + 1 : text.indexOf(token);
      wrapPreviewTextTokenAt(el, offset, token, 'subtitle-couple-divider', '이름 구분 기호');
    }
    if(keys.includes('subtitle-free-divider')){
      text = el.textContent;
      // 이름 사이에도 ·를 선택할 수 있으므로 자유 부제 앞의 마지막 점을 보호한다.
      const spacedAt = text.lastIndexOf(' · ');
      const offset = spacedAt >= 0 ? spacedAt + 1 : text.lastIndexOf('·');
      wrapPreviewTextTokenAt(el, offset, '·', 'subtitle-free-divider', '자유 부제 구분 기호');
    }
  }

  function previewSelectionOffsets(el){
    const selection = window.getSelection();
    if(!selection || !selection.rangeCount) return null;
    const range = selection.getRangeAt(0);
    if(!el.contains(range.startContainer) || !el.contains(range.endContainer)) return null;
    const beforeStart = document.createRange();
    beforeStart.selectNodeContents(el);
    beforeStart.setEnd(range.startContainer, range.startOffset);
    const beforeEnd = document.createRange();
    beforeEnd.selectNodeContents(el);
    beforeEnd.setEnd(range.endContainer, range.endOffset);
    return { start:beforeStart.toString().length, end:beforeEnd.toString().length };
  }

  // contenteditable 문단의 시작에서 Backspace, 끝에서 Delete를 누르면 브라우저가
  // 이웃 문단 DOM을 합칠 수 있다. 그 상태에서 blur 저장이 실행되면 현재 문단이 아닌
  // 인용문의 마지막 줄이나 구분선 너머 문단까지 수정 범위로 오인할 수 있으므로,
  // 문단 경계를 넘는 삭제만 막고 문단 내부 선택 삭제는 그대로 허용한다.
  function previewBoundaryDeleteBlocked(el, inputType){
    // 모바일 편집기와 단어·행 단위 삭제도 같은 경계를 넘을 수 있다.
    const direction = String(inputType).match(/^delete(?:Content|Word|SoftLine|HardLine)(Backward|Forward)$/i);
    if(!direction) return false;
    const selection = previewSelectionOffsets(el);
    if(!selection || selection.start !== selection.end) return false;
    const fullRange = document.createRange();
    fullRange.selectNodeContents(el);
    const length = fullRange.toString().length;
    if(direction[1].toLowerCase() === 'backward') return selection.start === 0;
    return selection.start === length;
  }

  function subtitleDividerEditBlocked(el, inputType){
    const dividers = Array.from(el.querySelectorAll('[data-preview-protected-token]'));
    const selection = previewSelectionOffsets(el);
    if(!dividers.length || !selection) return false;
    return dividers.some(divider => {
      const beforeDivider = document.createRange();
      beforeDivider.selectNodeContents(el);
      beforeDivider.setEndBefore(divider);
      const dividerStart = beforeDivider.toString().length;
      const dividerEnd = dividerStart + divider.textContent.length;
      if(selection.start !== selection.end){
        return selection.start < dividerEnd && selection.end > dividerStart;
      }
      if(/^delete.*Backward$/i.test(inputType)) return selection.start === dividerEnd;
      if(/^delete.*Forward$/i.test(inputType)) return selection.start === dividerStart;
      return false;
    });
  }

  // 키보드와 beforeinput의 줄바꿈을 같은 DOM 경로로 처리한다. 문단 끝에서도
  // 다음 입력이 새 줄에 놓이도록, 원문에 저장되지 않는 보조 br을 둔다.
  function insertPreviewSoftBreak(el){
    const selection = window.getSelection();
    if(!selection || !selection.rangeCount) return false;
    const range = selection.getRangeAt(0);
    if(!el.contains(range.startContainer) || !el.contains(range.endContainer)) return false;
    range.deleteContents();
    const br = document.createElement('br');
    range.insertNode(br);
    if(!el.querySelector('[data-preview-soft-break-placeholder]')){
      const after = document.createRange();
      after.selectNodeContents(el);after.setStartAfter(br);
      const remaining = after.cloneContents();
      remaining.querySelectorAll('[data-mosaic-generated="true"]').forEach(node => node.remove());
      if(!remaining.textContent && !remaining.querySelector('br')){
        const placeholder = document.createElement('br');
        placeholder.dataset.mosaicGenerated = 'true';
        placeholder.dataset.previewSoftBreakPlaceholder = 'true';
        placeholder.setAttribute('aria-hidden', 'true');
        el.append(placeholder);
      }
    }
    range.setStartAfter(br);range.collapse(true);
    selection.removeAllRanges();selection.addRange(range);
    return true;
  }

  // 병행 쌍의 한쪽은 원문 한 줄 안의 문구다. 외부 복사의 CR/LF가 그 쌍을
  // 별도 본문 줄로 쪼개지 않도록 해당 문구 안에서 붙여넣을 때만 공백으로 정리한다.
  function previewPasteWithinParallelPart(el){
    const selection=window.getSelection();
    if(!selection?.rangeCount)return false;
    const range=selection.getRangeAt(0);
    const part=node=>(node.nodeType===Node.ELEMENT_NODE ? node : node.parentElement)?.closest('.previewParallelText');
    const start=part(range.startContainer),end=part(range.endContainer);
    return !!start && start===end && el.contains(start) && start.dataset.parallelExcluded!=='true';
  }

  function bindDirectClipboard(el, descriptor, preservesLineBreaks, session){
    el.addEventListener('paste', event => {
      event.preventDefault();
      if(descriptor.protectedSubtitleTokens && subtitleDividerEditBlocked(el, 'insertFromPaste')) return;
      const pasted = (event.clipboardData || window.clipboardData).getData('text/plain');
      let plain = preservesLineBreaks
        ? pasted.replace(/\r\n?/g, '\n')
        : pasted.replace(/\s*\n\s*/g, ' ');
      if(session.parallelSnapshot && previewPasteWithinParallelPart(el)){
        session.parallelPastePending = true;
        plain=plain.replace(/[ \t]*\n\s*$/u,'').replace(/[ \t]*\n[ \t]*/g,' ');
      }
      document.execCommand('insertText', false, plain);
    });
    el.addEventListener('cut', event => {
      if(descriptor.protectedSubtitleTokens && subtitleDividerEditBlocked(el, 'deleteByCut')) event.preventDefault();
    });
  }

  function selectionOccurrence(range, text, src){
    let occurrenceRoot = src.block;
    if(src.block.querySelector(':scope > [data-mosaic-speaker-label="true"]')){
      let child = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
      while(child && child.parentElement !== src.block) child = child.parentElement;
      if(child && child.parentElement === src.block && child.contains(range.endContainer)) occurrenceRoot = child;
    }
    const prefixRange = range.cloneRange();
    prefixRange.selectNodeContents(occurrenceRoot);
    prefixRange.setEnd(range.startContainer, range.startOffset);
    const occurrence = previewRangeText(prefixRange).split(text).length - 1;

    // 이미 걸려 있는 서식 감지 (선택 지점을 감싸는 <strong>/<em> 찾기)
    return occurrence;
  }

  // 원본 텍스트에서 srcRaw 줄을 떼어내 destRaw 줄 앞에 끼워넣음 (destRaw=null이면 맨 끝)
  function moveLineInText(text, srcRaw, destRaw, preserveSourceGap = false){
    let lines = text.split('\n');
    const moved = lines[srcRaw];
    if(moved === undefined) return text;
    // 코멘트 사진의 빈 자리는 문단 경계다. [BR] 앞뒤 글자를 새로 합치지 않는다.
    if(preserveSourceGap) clearCommentImageLine(lines, srcRaw);
      else lines.splice(srcRaw, 1);
    let dest = destRaw;
    if(dest === null || dest === undefined){
      if(lines.length && lines[lines.length - 1].trim() !== '') lines.push('');
      lines.push(moved);
    } else {
      if(dest > srcRaw && !preserveSourceGap) dest -= 1;   // 앞쪽을 뺐으니 목적지가 한 칸 당겨짐
      dest = Math.max(0, Math.min(lines.length, dest));
      const insert = [];
      if(dest > 0 && lines[dest - 1].trim() !== '') insert.push('');
      insert.push(moved);
      if(dest < lines.length && lines[dest].trim() !== '') insert.push('');
      lines.splice(dest, 0, ...insert);
    }
    return lines.join('\n');
  }

  // 대사 옵션 3–5가 한 원문 줄을 여러 출력 블록으로 나눈 경계에 구분 요소를 놓으면,
  // 그 원문 줄을 실제 줄들로 분리하고 선택한 경계에 원래 마커를 삽입한다.
  function moveSeparatorIntoSplitLine(text, srcRaw, destInfo, settings){
    if(!destInfo || destInfo.kind !== 'line' || destInfo.partCount <= 1 || destInfo.partIndex <= 0) return null;
    const lines = String(text).split('\n');
    const moved = lines[srcRaw];
    const targetRaw = destInfo.startRaw;
    const targetLine = lines[targetRaw];
    if(moved === undefined || targetLine === undefined || srcRaw === targetRaw) return null;
    if(!/^\s*\[(?:HR(?:[2-4])?|GAP)\]\s*$/i.test(moved)) return null;

    const parts = MosaicRenderer.splitDialogueLineForOutput(targetLine, settings)
      .map(part => String(part).trim())
      .filter(Boolean);
    const splitAt = destInfo.partIndex;
    if(parts.length !== destInfo.partCount || splitAt <= 0 || splitAt >= parts.length) return null;

    // 사용자가 원문에 넣었던 바깥쪽 들여쓰기·후행 공백은 첫/마지막 조각에 보존한다.
    const leading = (targetLine.match(/^\s*/) || [''])[0];
    const trailing = (targetLine.match(/\s*$/) || [''])[0];
    parts[0] = leading + parts[0];
    parts[parts.length - 1] += trailing;

    // 먼저 기존 구분선을 떼어낸 뒤 대상 원문 줄의 변경된 인덱스를 계산한다.
    lines.splice(srcRaw, 1);
    const adjustedTarget = targetRaw - (srcRaw < targetRaw ? 1 : 0);
    const replacement = [
      ...parts.slice(0, splitAt),
      moved.trim(),
      ...parts.slice(splitAt)
    ];
    lines.splice(adjustedTarget, 1, ...replacement);
    return lines.join('\n');
  }

  function previewSeparatorType(block){
    if(!block || block.dataset.mosaicGenerated !== 'true' || block.tagName !== 'DIV') return null;
    if(['hr', 'hr2', 'hr3', 'hr4'].includes(block.dataset.mosaicSeparator)) return block.dataset.mosaicSeparator;
    if(block.style.height === '1px') return 'hr';
    if(block.textContent.trim() === '✦' || (block.textContent.trim() === '✦ ✦ ✦' && block.style.letterSpacing)) return 'hr2';
    if(block.textContent.trim() === '· · ·' && block.style.letterSpacing) return 'hr3';
    return null;
  }

  class PreviewInteractions {
    constructor(host){
      this.host = host;
    }

    previewEditState = {
      drag:null,
      selection:null,
      selectionTimer:null,
      selectionReveal:false,
      selectionMouseDown:false,
      selectionPointerType:'mouse',
      block:null,
      ready:false,
      committing:false
    };

    // ---------- 미리보기에서 선택해 서식 적용 ----------
    // 미리보기 글자를 드래그하면 작은 도구막대가 뜨고, 굵게/강조를 본문에 바로 적용함.
    // 이미 서식이 걸린 부분을 고르면 해당 버튼이 켜지고, 다시 누르면 서식이 해제된다.
    // 최상위 문단(접기 블록 밖)만 대상으로 하며, 선택한 글자를 원본 줄에서 찾아 마커로 감싼다.
    FMT_WRAP = { bold: '**', emphasis: '*' };

    FMT_TAG = { bold: 'STRONG', emphasis: 'EM' };

    // 기존 공개 정규식은 지원 엔진에서 유지한다. 앱의 서식 범위 계산은
    // formatMatches를 사용하며 구형 Safari의 시작을 막는 정규식 리터럴을 두지 않는다.
    legacyEmphasisPattern = legacyEmphasisRegex();

    FMT_RE = {
      // 새 입력은 **만 만들지만, 기존 로그의 __ 굵기도 읽고 해제할 수 있게 남긴다.
      bold: /__(.+?)__|\*\*(.+?)\*\*/g,
      emphasis: this.legacyEmphasisPattern
    };

    CENTER_RE = /^(>\s?)?\[C\]\s*/i;

    // 줄 맨 앞 또는 인용 뒤의 [C]
    previewDirectEditDescriptors = new WeakMap();

    pendingCompositionEdit = null;

    outputRulePreviewState = {spans:new WeakMap(),blocks:new WeakMap(),markers:[],selection:[],menu:null};

    parallelPreviewState = {spans:new WeakMap(),selection:[]};

    changeParallelOccurrences(targets,exclude){
      const valid=targets.filter(target=>target.ta.isConnected && target.ta.value===target.body && target.revision===this.host.currentPreviewRevision() && !target.block?.dataset.previewEditChanged);
      if(!valid.length){this.hideOutputRulePopover();this.hideSelToolbar();return;}
      const perCard=new Map();
      valid.forEach(target=>{
        const current=this.host.sourceMap.parallelCardCandidates(target.ta).find(item=>item.sourceStart===target.item.start && item.sourceEnd===target.item.end && item.kind===target.item.kind && item.text===target.item.text);
        if(!current)return;
        const items=(perCard.get(target.ta) || this.host.sourceMap.editorParallelExclusions(target.ta)).filter(item=>item.start!==target.item.start || item.end!==target.item.end || item.kind!==target.item.kind);
        if(exclude)items.push({...target.item});perCard.set(target.ta,items);
      });
      if(!perCard.size)return;
      if([...perCard.values()].some(items=>items.length>1000)){this.host.showNoticeToast('카드당 병행 예외는 최대 1,000개까지 저장할 수 있습니다.');return;}
      this.host.snapshotCards();
      perCard.forEach((items,textarea)=>this.host.sourceMap.setParallelExclusions(textarea,MosaicState.normalizeParallelExclusions(items,textarea.value)));
      this.hideOutputRulePopover();this.hideSelToolbar();this.previewEditState.committing=true;
      try{this.host.uiUpdateEffects.committedChange();}finally{this.previewEditState.committing=false;}
      this.host.showUndoToast(exclude?'선택한 부분만 병행 제외.':'선택한 부분에 병행 다시 적용.');
    }

    hideOutputRulePopover = () => {
      const menu = document.getElementById('outputRulePopover');
      if(menu){ menu.hidden = true; menu.replaceChildren(); }
      this.outputRulePreviewState.menu = null;
    };

    changeOutputRuleOccurrences(targets, exclude){
      const valid = targets.filter(target => target.ta.isConnected && target.ta.value === target.body
        && target.revision === this.host.currentPreviewRevision()
        && !target.block?.dataset.previewEditChanged);
      const settings = this.host.getSettings();
      const current = valid.filter(target => (settings[target.item.kind === 'name' ? 'nameRules' : 'keywordRules'] || [])
        .some(rule => rule.enabled !== false && rule.id === target.item.ruleId
        && rule.from === target.item.from && rule.to === target.item.to));
      if(!current.length){ this.hideOutputRulePopover(); this.hideSelToolbar(); return; }
      const perCard = new Map();
      current.forEach(target => {
        if(!perCard.has(target.ta)) perCard.set(target.ta,this.host.sourceMap.editorOutputRuleExclusions(target.ta).slice());
        let items = perCard.get(target.ta);
        const key = outputRuleOccurrenceKey(target.item);
        items = items.filter(item => outputRuleOccurrenceKey(item) !== key);
        if(exclude){
          const {kind,ruleId,from,to,start,end,text} = target.item;
          items.push({kind,ruleId,from,to,start,end,text});
        }
        perCard.set(target.ta,items);
      });
      if(Array.from(perCard.values()).some(items => items.length > 1000)){
        this.hideOutputRulePopover(); this.hideSelToolbar();
        this.host.showNoticeToast('카드당 치환 예외는 최대 1,000개까지 저장할 수 있습니다.');
        return;
      }
      this.host.snapshotCards();
      perCard.forEach((items,textarea) => this.host.sourceMap.setOutputRuleExclusions(textarea,MosaicState.normalizeOutputRuleExclusions(items,textarea.value)));
      this.hideOutputRulePopover(); this.hideSelToolbar();
      this.previewEditState.committing = true;
      try { this.host.uiUpdateEffects.committedChange(); }
      finally { this.previewEditState.committing = false; }
      this.host.showUndoToast(exclude ? '선택한 부분만 치환 제외.' : '선택한 부분에 규칙 다시 적용.');
    }

    showOutputRulePopover(targets, rect){
      const menu = document.getElementById('outputRulePopover');
      this.hideOutputRulePopover();
      if(!menu || !targets.length || targets.some(target => target.block?.dataset.previewEditChanged)) return;
      this.hideSelToolbar(); this.hideBlockToolbar();
      this.outputRulePreviewState.menu = targets;
      targets.forEach(target => {
        const row = document.createElement('div'); row.className = 'outputRuleChoice';
        const text = document.createElement('span');
        text.textContent = target.item.deleted ? target.item.text
          : `${target.item.from} → ${target.item.to || '삭제'}`;
        const button = document.createElement('button'); button.type = 'button';
        button.textContent = target.item.excluded ? '다시 적용' : target.item.deleted ? '이 부분 삭제 제외' : '이 부분 치환 제외';
        button.addEventListener('click', () => this.changeOutputRuleOccurrences([target],!target.item.excluded));
        row.append(text,button); menu.append(row);
      });
      menu.hidden = false;
      menu.style.left = Math.max(8,Math.min(window.innerWidth-menu.offsetWidth-8,rect.left))+'px';
      menu.style.top = Math.max(8,Math.min(window.innerHeight-menu.offsetHeight-8,rect.bottom+6))+'px';
    }

    layoutOutputRuleMarkers(){
      const root = document.getElementById('previewWrap');
      if(!root) return;
      const base = root.getBoundingClientRect();
      this.outputRulePreviewState.markers.forEach(({button,block,after}) => {
        let hidden = !block.isConnected;
        for(let parent = block; parent; parent = parent.parentElement){
          if(parent.tagName === 'DETAILS' && !parent.open && !parent.querySelector(':scope > summary')?.contains(block)) hidden = true;
        }
        button.hidden = hidden || !block.getClientRects().length;
        const rect = block.getBoundingClientRect();
        button.style.top = `${(after ? rect.bottom : rect.top)-base.top+root.scrollTop}px`;
        button.style.left = `${Math.max(0,rect.left-base.left+root.scrollLeft-25)}px`;
      });
    }

    markOutputRuleSpans(overlapping, block, ranges, chars){
      const perNode = new Map(), blockTargets = new Set();
      chars.points.forEach((point,index) => {
        const range = ranges[index]; if(!point || !range) return;
        const matched = overlapping(range);
        if(!matched.length) return;
        matched.forEach(target => { target.block = block; blockTargets.add(target); });
        if(!perNode.has(point.node)) perNode.set(point.node,[]);
        perNode.get(point.node).push({offset:point.offset,targets:matched});
      });
      this.outputRulePreviewState.blocks.set(block,Array.from(blockTargets));
      perNode.forEach((chars,node) => {
        const runs = [];
        chars.forEach(char => {
          const previous = runs[runs.length-1];
          if(previous && previous.end === char.offset && previous.targets.length === char.targets.length
              && previous.targets.every((target,i) => target === char.targets[i])) previous.end++;
            else runs.push({start:char.offset,end:char.offset+1,targets:char.targets});
        });
        let tail = node.data.length; const fragment = document.createDocumentFragment();
        runs.reverse().forEach(run => {
          fragment.prepend(document.createTextNode(node.data.slice(run.end,tail)));
          const span = document.createElement('span'); span.className = 'previewRuleText';
          span.dataset.ruleExcluded = String(run.targets.every(target => target.item.excluded));
          span.textContent = node.data.slice(run.start,run.end);
          this.outputRulePreviewState.spans.set(span,run.targets); fragment.prepend(span); tail = run.start;
        });
        fragment.prepend(document.createTextNode(node.data.slice(0,tail))); node.replaceWith(fragment);
      });
    }

    decorateRuleBlocks({ ta, lines, offsets, currentSettings, projections, blocks, overlapping }){
      blocks.forEach(block => {
        const descriptor = this.previewDirectEditDescriptors.get(block);
        const rawLines = descriptor.rawLines || [descriptor.raw];
        let text = '', ranges = [];
        rawLines.forEach((raw,index) => {
          const projection = projections[raw]; if(!projection) return;
          const display = this.host.sourceMap.outputSourceDisplayProjectionMap(lines[raw].replace(/\[BR\]\s*$/i,''),{...this.host.sourceMap.outputRuleLineSettings(ta,raw,0,currentSettings),
          parallelExclusions:this.host.sourceMap.editorParallelExclusions(ta),outputRuleSourceOffset:offsets[raw]});
          const start = display.text.length-display.text.trimStart().length, end = display.text.trimEnd().length;
          if(index){ text += '\n'; ranges.push(null); }
          text += display.text.slice(start,end);
          display.map.slice(start,end).forEach((at,index) => ranges.push(!display.protected?.[start+index]
            ? {start:offsets[raw]+at,end:offsets[raw]+display.ends[start+index]} : null));
        });
        const chars = outputRuleBlockCharacters(block);
        let at = text.indexOf(chars.text);
        const firstSegment = descriptor.sourceSegments?.[0];
        const bounds = firstSegment || descriptor.sourceBounds;
        if(descriptor.segmented && bounds){
          const raw = firstSegment ? firstSegment.raw : descriptor.raw;
          while(at >= 0 && ranges[at] && ranges[at].start < offsets[raw]+bounds.start) at = text.indexOf(chars.text,at+1);
        }
        if(!chars.text || at < 0 || chars.text !== previewEditableText(block,true)) return;
        ranges = ranges.slice(at,at+chars.text.length);
        this.markOutputRuleSpans(overlapping, block, ranges, chars);
      });
    }

    groupDeletedRules({ preview, deletionGroups, contexts, editors, ta, offsets, blocks, targets }){
      targets.filter(target => target.item.deleted).forEach(target => {
        const raw = offsets.findLastIndex(start => start <= target.item.start);
        let block = blocks.find(block => { const descriptor = this.previewDirectEditDescriptors.get(block); return descriptor.raw <= raw && descriptor.rawEnd >= raw; })
          || blocks.find(block => this.previewDirectEditDescriptors.get(block).raw > raw);
        let after = false;
        if(!block && blocks.length){ block = blocks[blocks.length-1]; after = true; }
        if(!block){
          const sourceIndex = editors.indexOf(ta.closest('.cardEditor'));
          block = contexts.find(ctx => ctx.sourceIndex >= sourceIndex)?.cardEl;
          if(!block && contexts.length){ block = contexts[contexts.length-1].cardEl; after = true; }
          block ||= preview;
        }
        target.block = block;
        if(!deletionGroups.has(block)) deletionGroups.set(block,new Map());
        const positions = deletionGroups.get(block);
        if(!positions.has(after)) positions.set(after,[]);
        positions.get(after).push(target);
      });
    }

    decorateEditorRules({ settings, revision, preview, deletionGroups, contexts, editors, ta }){
      if(ta.closest('.cardEditor').dataset.outputVisible === 'false') return;
      const body = ta.value, lines = body.split('\n'), offsets = []; let offset = 0;
      lines.forEach(line => { offsets.push(offset); offset += line.length+1; });
      const currentSettings = {...settings,outputRuleExclusions:this.host.sourceMap.editorOutputRuleExclusions(ta),trackOutputRuleOccurrences:true};
      const projections = lines.map((line,raw) => MosaicParser.outputTextProjection(line,
      {...this.host.sourceMap.outputRuleLineSettings(ta,raw,0,currentSettings),outputRuleSourceOffset:offsets[raw]}));
      const items = projections.flatMap(projection => projection.occurrences);
      if(!items.length) return;
      const blocks = Array.from(preview.querySelectorAll('[data-preview-edit-type="body"]'))
        .filter(block => this.previewDirectEditDescriptors.get(block)?.ta === ta);
      const targets = items.map(item => ({ta,body,revision,item,block:null}));
      const ordered = targets.filter(target => !target.item.deleted).sort((a,b) => a.item.start-b.item.start);
      const maxEnds = []; ordered.forEach((target,index) => maxEnds.push(Math.max(index ? maxEnds[index-1] : 0,target.item.end)));
      const overlapping = range => {
        let low = 0, high = ordered.length;
        while(low < high){ const mid = (low+high) >>> 1; if(ordered[mid].item.start < range.end) low = mid+1; else high = mid; }
        const result = [];
        for(let i=low-1;i>=0 && maxEnds[i] > range.start;i--) if(ordered[i].item.end > range.start) result.push(ordered[i]);
        return result.reverse();
      };
      this.decorateRuleBlocks({ ta, lines, offsets, currentSettings, projections, blocks, overlapping });
      this.groupDeletedRules({ preview, deletionGroups, contexts, editors, ta, offsets, blocks, targets });
    }

    renderDeletedRules(preview, deletionGroups){
      deletionGroups.forEach((positions,block) => positions.forEach((group,after) => {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'previewRuleDeletion';
        button.textContent = '⋯'; button.setAttribute('aria-label',`삭제된 문구 ${group.length}개 보기`);
        button.title = '삭제된 문구 보기';
        button.addEventListener('mousedown',event => event.preventDefault());
        button.addEventListener('click',event => {
          this.showOutputRulePopover(group,button.getBoundingClientRect());
          if(event.detail === 0) document.querySelector('#outputRulePopover button')?.focus();
        });
        // 갱신 때 소멸하는 블록에만 이벤트를 묶는다. 영구 preview 루트는 별도로 처리한다.
        if(block !== preview){
          block.addEventListener('pointerenter',() => button.classList.add('isVisible'));
          block.addEventListener('pointerleave',() => button.classList.remove('isVisible'));
          block.addEventListener('focusin',() => button.classList.add('isVisible'));
          block.addEventListener('focusout',() => button.classList.remove('isVisible'));
          }else button.classList.add('isVisible');
        document.getElementById('previewWrap').append(button);
        this.outputRulePreviewState.markers.push({button,block,after});
      }));
      this.layoutOutputRuleMarkers();
    }

    decorateOutputRuleOccurrences(){
      document.querySelectorAll('#preview .previewRuleText').forEach(span => span.replaceWith(...span.childNodes));
      this.outputRulePreviewState.markers.forEach(({button}) => button.remove());
      this.outputRulePreviewState.markers = [];
      this.outputRulePreviewState.spans = new WeakMap(); this.outputRulePreviewState.blocks = new WeakMap();
      const settings = this.host.getSettings();
      if(![...(settings.nameRules || []),...(settings.keywordRules || [])].some(rule => rule.enabled !== false)) return;
      const revision = this.host.currentPreviewRevision();
      const preview = this.host.uiElements.preview;
      const deletionGroups = new Map();
      const contexts = this.previewCardContexts();
      const editors = Array.from(document.querySelectorAll('#cardEditors .cardEditor'));
      document.querySelectorAll('#cardEditors .cardEditor:not([data-block-type="comment"]) textarea').forEach(ta => {
        this.decorateEditorRules({ settings, revision, preview, deletionGroups, contexts, editors, ta });
      });
      this.renderDeletedRules(preview, deletionGroups);
    }

    markParallelSpans(perNode){
      perNode.forEach((points,node)=>{
        const runs=[];points.forEach(point=>{
          const previous=runs.at(-1);
          if(previous && previous.end===point.offset && previous.targets.every((target,i)=>target.item===point.targets[i]?.item) && previous.targets.length===point.targets.length)previous.end++;
            else runs.push({start:point.offset,end:point.offset+1,targets:point.targets});
        });
        const fragment=document.createDocumentFragment();let tail=node.data.length;
        runs.reverse().forEach(run=>{
          fragment.prepend(document.createTextNode(node.data.slice(run.end,tail)));
          const span=document.createElement('span');span.className='previewParallelText';span.textContent=node.data.slice(run.start,run.end);
          span.dataset.parallelExcluded=String(run.targets.every(target=>target.excluded));
          this.parallelPreviewState.spans.set(span,run.targets);fragment.prepend(span);tail=run.start;
        });
        fragment.prepend(document.createTextNode(node.data.slice(0,tail)));node.replaceWith(fragment);
      });
    }

    decorateParallelOccurrences(){
      this.parallelPreviewState.spans=new WeakMap();
      const settings=this.host.getSettings(),revision=this.host.currentPreviewRevision();
      this.previewCardContexts().forEach(({ta:textarea})=>{
        const body=textarea.value,candidates=this.host.sourceMap.parallelCardCandidates(textarea,settings);if(!candidates.length)return;
        const targets=candidates.map(candidate=>({parallel:true,ta:textarea,body,revision,excluded:candidate.excluded,
        item:{kind:candidate.kind,start:candidate.sourceStart,end:candidate.sourceEnd,text:candidate.text},block:null}));
        const lines=body.split('\n'),offsets=[];let offset=0;lines.forEach(line=>{offsets.push(offset);offset+=line.length+1;});
        this.host.uiElements.preview.querySelectorAll('[data-preview-edit-type="body"]').forEach(block=>{
          const descriptor=this.previewDirectEditDescriptors.get(block);if(descriptor?.ta!==textarea)return;
          let text='',ranges=[];
          (descriptor.rawLines || [descriptor.raw]).forEach((raw,index)=>{
            const display=this.host.sourceMap.outputSourceDisplayProjectionMap((lines[raw] || '').replace(/\[BR\]\s*$/i,''),this.host.sourceMap.outputRuleLineSettings(textarea,raw));
            const start=display.text.length-display.text.trimStart().length,end=display.text.trimEnd().length;
            if(index){text+='\n';ranges.push(null);}text+=display.text.slice(start,end);
            for(let i=start;i<end;i++)ranges.push({start:offsets[raw]+display.map[i],end:offsets[raw]+display.ends[i]});
          });
          const chars=outputRuleBlockCharacters(block);let at=text.indexOf(chars.text);
          const first=descriptor.sourceSegments?.[0],bounds=first || descriptor.sourceBounds;
          if(descriptor.segmented && bounds){const raw=first ? first.raw : descriptor.raw;while(at>=0 && ranges[at]?.start<offsets[raw]+bounds.start)at=text.indexOf(chars.text,at+1);}
          if(!chars.text || at<0 || chars.text!==previewEditableText(block,true))return;
          const ownedTargets=targets.map(target=>({...target,block}));
          const perNode=new Map();
          chars.points.forEach((point,index)=>{
            const range=ranges[at+index];if(!point || !range)return;
            const matched=ownedTargets.filter(target=>range.start<target.item.end && range.end>target.item.start);
            if(!matched.length)return;
            if(!perNode.has(point.node))perNode.set(point.node,[]);perNode.get(point.node).push({offset:point.offset,targets:matched});
          });
          this.markParallelSpans(perNode);
        });
      });
    }

    syncSelectionOutputRuleActions(range, block){
      const targets = new Set();
      if(!block.dataset.previewEditChanged) block.querySelectorAll('.previewRuleText').forEach(span => {
        // intersectsNode만 쓰면 선택 경계에 닿은 옆 단어까지 포함하므로 실제 글자 교집합을 검사한다.
        const spanRange = document.createRange(); spanRange.selectNodeContents(span);
        if(range.compareBoundaryPoints(Range.END_TO_START,spanRange) < 0
          && range.compareBoundaryPoints(Range.START_TO_END,spanRange) > 0){
          (this.outputRulePreviewState.spans.get(span) || []).forEach(target => targets.add(target));
        }
      });
      this.outputRulePreviewState.selection = Array.from(targets);
      document.querySelectorAll('#selToolbar [data-rule-action]').forEach(button => {
        button.hidden = !this.outputRulePreviewState.selection.some(target => target.item.excluded === (button.dataset.ruleAction === 'apply'));
      });
      const pairs=new Set();
      if(!block.dataset.previewEditChanged)block.querySelectorAll('.previewParallelText').forEach(span=>{
        const r=document.createRange();r.selectNodeContents(span);
        if(range.compareBoundaryPoints(Range.END_TO_START,r)<0 && range.compareBoundaryPoints(Range.START_TO_END,r)>0)(this.parallelPreviewState.spans.get(span) || []).forEach(target=>pairs.add(target));
      });
      this.parallelPreviewState.selection=[...pairs];
      document.querySelectorAll('#selToolbar [data-parallel-action]').forEach(button=>{button.hidden=!this.parallelPreviewState.selection.some(target=>target.excluded===(button.dataset.parallelAction==='apply'));});
    }

    bindRuleSelectionActions(){
      document.querySelectorAll('#selToolbar [data-rule-action]').forEach(button => {
        button.addEventListener('mousedown',event => event.preventDefault());
        button.addEventListener('click',() => {
          if(!this.syncSelectionForAction()) return;
          this.changeOutputRuleOccurrences(this.outputRulePreviewState.selection
            .filter(target => target.item.excluded === (button.dataset.ruleAction === 'apply')),button.dataset.ruleAction === 'exclude');
        });
      });
      document.querySelectorAll('#selToolbar [data-parallel-action]').forEach(button=>{
        button.addEventListener('mousedown',event=>event.preventDefault());
        button.addEventListener('click',()=>{
          if(!this.syncSelectionForAction()) return;
          this.changeParallelOccurrences(this.parallelPreviewState.selection.filter(target=>target.excluded===(button.dataset.parallelAction==='apply')),button.dataset.parallelAction==='exclude');
        });
      });
    }

    bindOutputRuleInteractions(){
      this.host.bindUIFeatureEvents('output-rule-occurrences',() => {
        const menu = document.getElementById('outputRulePopover');
        menu.addEventListener('mousedown',event => event.preventDefault());
        this.host.uiElements.preview.addEventListener('click',event => {
          const selection = window.getSelection();
          if(selection && !selection.isCollapsed) return;
          const span = event.target.closest('.previewRuleText');
          // 병행 제외·다시 적용은 선택 도구막대에서만 처리하고, 클릭 팝업은 치환에만 쓴다.
          if(span){
            const anchor = event.target.closest('.previewParallelText') || span;
            this.showOutputRulePopover(this.outputRulePreviewState.spans.get(span) || [],anchor.getBoundingClientRect());
          }
        });
        document.addEventListener('mousedown',event => {
          if(!event.target.closest('#outputRulePopover, #selToolbar, .previewRuleDeletion')) this.hideOutputRulePopover();
        });
        ['beforeinput','input','compositionstart'].forEach(type => this.host.uiElements.preview.addEventListener(type,() => {
          this.hideOutputRulePopover(); this.hideSelToolbar();
        },true));
        document.addEventListener('keydown',event => { if(event.key === 'Escape') this.hideOutputRulePopover(); });
        document.addEventListener('scroll',event => {
          if(event.target === document || event.target === document.documentElement
              || event.target === document.body || this.host.uiElements.previewArea.contains(event.target)) this.hideOutputRulePopover();
        },true);
        window.addEventListener('resize',this.hideOutputRulePopover);
        this.bindRuleSelectionActions();
      });
    }

    hideSelToolbar(){
      clearTimeout(this.previewEditState.selectionTimer);
      this.previewEditState.selectionTimer = null;
      this.previewEditState.selectionReveal = false;
      const bar = document.getElementById('selToolbar');
      bar.style.display = 'none';
      bar.querySelectorAll('button').forEach(b => b.classList.remove('active'));
      this.previewEditState.selection = null;
      this.outputRulePreviewState.selection = [];
      this.parallelPreviewState.selection = [];
    }

    hideBlockToolbar(){
      const bar = document.getElementById('blockToolbar');
      bar.style.display = 'none';
      this.previewEditState.block = null;
    }

    showBlockToolbar(ctx){
      this.hideSelToolbar();
      // 구분선·이미지의 mousedown은 기본 포커스 이동을 막는다. 왼쪽 입력창 포커스가
      // 남아 도구막대가 숨겨지지 않도록 미리보기 메뉴를 열기 전에 해제한다.
      const active = document.activeElement;
      if(active && active.closest && active.closest('#sidebar')) active.blur();
      document.body.classList.remove('sidebarFieldActive');
      if(!previewBlockContextCurrent(ctx)){ this.hideBlockToolbar(); return; }
      this.previewEditState.block = ctx;
      const bar = document.getElementById('blockToolbar');
      const isImage = ctx.type === 'img';
      const isHeading = ctx.type === 'heading';
      bar.setAttribute('aria-label', isHeading ? '마크다운 소제목 단계 변경' : (isImage ? `${ctx.comment ? '코멘트' : '본문'} 이미지 편집` : '문단 구분 요소 편집'));
      bar.querySelectorAll('[data-separator-type]').forEach(button => {
        const isSeparator = !isImage && !isHeading;
        const isCurrent = isSeparator && button.dataset.separatorType === ctx.type;
        button.hidden = !isSeparator;
        button.classList.toggle('active', isCurrent);
        button.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');
      });
      bar.querySelector('[data-block-action="ratio"]').hidden = !isImage;
      bar.querySelector('[data-block-action="caption"]').hidden = !isImage;
      bar.querySelector('[data-block-action="delete"]').hidden = isHeading;
      bar.querySelectorAll('[data-heading-level]').forEach(button => {
        const level = Number(button.dataset.headingLevel);
        button.hidden = !isHeading;
        button.classList.toggle('active', isHeading && level === ctx.level);
        button.setAttribute('aria-pressed', isHeading && level === ctx.level ? 'true' : 'false');
      });
      positionBlockToolbar(ctx, bar, isHeading);
    }

    editBodyImageText(text, raw, action, comment = false){
      const lines = text.split('\n');
      if(lines[raw] === undefined) return null;
      const parsed = MosaicRenderer.parseBodyImageLine(lines[raw]);
      if(!parsed) return null;

      if(action === 'delete'){
        // 코멘트는 사진 위 [BR]이 아래의 다른 문단과 합쳐지지 않도록 빈 줄을 남긴다.
        if(comment) clearCommentImageLine(lines, raw);
          else lines.splice(raw, 1);
        return { text:lines.join('\n'), message:`${comment ? '코멘트' : '본문'} 이미지 삭제.` };
      }

      if(action === 'ratio'){
        const input = prompt('이미지 가로 비율 (10~100%)\n세로 크기는 원본 비율에 맞춰 자동 조절됩니다.', String(parsed.width));
        if(input === null) return null;
        const width = Number(String(input).replace('%', '').trim());
        if(!Number.isInteger(width) || width < 10 || width > 100){
          this.host.showNoticeToast('비율은 10~100 사이의 정수로 입력하세요.');
          return null;
        }
        lines[raw] = buildBodyImageLine(parsed, width, parsed.caption);
        return { text:lines.join('\n'), message:`이미지 비율을 ${width}%로 변경.` };
      }

      if(action === 'caption'){
        const input = prompt('이미지 캡션\n빈칸으로 저장하면 캡션이 삭제됩니다.', parsed.caption);
        if(input === null) return null;
        const caption = input.replace(/[\r\n]+/g, ' ').trim();
        lines[raw] = buildBodyImageLine(parsed, parsed.width, caption);
        return { text:lines.join('\n'), message:caption ? '이미지 캡션 수정.' : '이미지 캡션 삭제.' };
      }

      return null;
    }

    finishBlockToolbarAction(action){
      if(!this.previewEditState.block) return;
      const context = this.previewEditState.block;
      if(!previewBlockContextCurrent(context)){ this.hideBlockToolbar(); return; }
      const { ta:textarea, raw, type, comment } = context;
      const result = type === 'heading'
        ? editHeadingLevelText(textarea.value, raw, action)
        : (type === 'img'
        ? this.editBodyImageText(textarea.value, raw, action, comment)
        : editSeparatorText(textarea.value, raw, type, action));
      if(!result || !previewBlockContextCurrent(context)){ this.hideBlockToolbar(); return; }
      this.host.snapshotCards();
      textarea.value = result.text;
      this.hideBlockToolbar();
      this.host.uiUpdateEffects.committedChange();
      this.host.showUndoToast(result.message);
    }

    bindBlockToolbarEvents(){
      this.host.bindUIFeatureEvents('block-toolbar', () => {
        document.querySelectorAll('#blockToolbar button').forEach(btn => {
          btn.addEventListener('mousedown', event => event.preventDefault());
          btn.addEventListener('click', () => this.finishBlockToolbarAction(btn.dataset.blockAction));
        });
      });
    }

    previewCardContexts(){
      const preview = this.host.uiElements.preview;
      const editors = Array.from(document.querySelectorAll('#cardEditors .cardEditor'));
      // 출력 순서를 추측하지 않고 MosaicRenderer.buildCard가 기록한 원래 카드 번호로 직접 연결한다.
      // 빈 카드·접기·카드 제목이 중간에 섞여도 다른 카드 textarea로 밀리지 않는다.
      return Array.from(preview.querySelectorAll(':scope > [data-mosaic-card-index]')).map(cardEl => {
        const sourceIndex = Number(cardEl.dataset.mosaicCardIndex);
        const editor = Number.isInteger(sourceIndex) ? editors[sourceIndex] : null;
        return {
          cardEl,
          sourceIndex,
          ed:editor || null,
          ta:editor ? editor.querySelector('textarea') : null
        };
      }).filter(ctx => ctx.ta);
    }

    previewCommentContexts(){
      const preview = this.host.uiElements.preview;
      const editors = Array.from(document.querySelectorAll('#cardEditors .cardEditor'));
      return Array.from(preview.querySelectorAll(':scope > [data-mosaic-comment-index]')).map(commentEl => {
        const sourceIndex = Number(commentEl.dataset.mosaicCommentIndex);
        const editor = Number.isInteger(sourceIndex) ? editors[sourceIndex] : null;
        const validEditor = editor && editor.dataset.blockType === 'comment' ? editor : null;
        return {
          commentEl,
          sourceIndex,
          ed:validEditor,
          ta:validEditor ? validEditor.querySelector('textarea') : null
        };
      }).filter(ctx => ctx.ta);
    }

    // 미리보기 최소 글자 블록과 원문 줄은 렌더 순서가 같다.
    // 이 순서 매핑은 접기 내부·접기 제목까지 포함해 최상위 블록만 보던 누락을 피한다.
    findBlockSource(node){
      const originEl = node && node.nodeType === 1 ? node : node && node.parentElement;
      if(!originEl || originEl.closest('[data-mosaic-speaker-label="true"], [data-mosaic-footer="true"], [data-mosaic-credit="true"], [data-mosaic-generated="true"]')) return null;
      const context = this.previewCardContexts().find(item => item.cardEl.contains(node));
      if(!context) return null;
      const blocks = previewSourceBlocks(context.cardEl);
      const block = blocks.find(item => item.contains(node));
      if(!block) return null;
      const entries = this.host.sourceMap.sourceDisplayEntries(context.ta);
      if(blocks.length !== entries.length) return null;
      const entry = entries[blocks.indexOf(block)];
      if(!previewSourceMatches(block, entry)) return null;
      return {
        ta:context.ta,
        block,
        raw:entry.raw,
        rawEnd:entry.rawEnd === undefined ? entry.raw : entry.rawEnd,
        rawLines:entry.rawLines,
        sourceSegments:entry.sourceSegments,
        softBreak:!!entry.softBreak,
        segmented:!!entry.segmented,
        sourceBounds:entry.sourceBounds || null
      };
    }

    previewParallelEditHints(el,before){
      const after=previewParallelEditSnapshot(el,before.anchors.map(anchor=>anchor.node));
      if(!after)return null; // 전체 붙여넣기로 구획이 사라지면 기존의 경계 보호 경로를 쓴다.
      const boundaries=[[0,0]];
      before.anchors.forEach((anchor,index)=>{
        boundaries.push([anchor.start,after.anchors[index].start],[anchor.end,after.anchors[index].end]);
      });
      boundaries.push([before.text.length,after.text.length]);
      const hunks=[];
      for(let index=1;index<boundaries.length;index++){
        const [start,nextStart]=boundaries[index-1],[end,nextEnd]=boundaries[index];
        if(end<start || nextEnd<nextStart)return null;
        const old=before.text.slice(start,end),next=after.text.slice(nextStart,nextEnd);
        if(old===next)continue;
        let left=0,right=old.length,nextRight=next.length;
        while(left<right && left<nextRight && old[left]===next[left])left++;
        while(right>left && nextRight>left && old[right-1]===next[nextRight-1]){right--;nextRight--;}
        const changes=this.host.sourceMap.parallelEditHunks(old.slice(left,right),next.slice(left,nextRight),start+left);
        if(!changes)return null;
        hunks.push(...changes);
      }
      const oldLines=before.text.split('\n'),nextLines=after.text.split('\n');
      if(oldLines.length!==nextLines.length)return null;
      const result=[];let offset=0,used=0;
      for(let index=0;index<oldLines.length;index++){
        const line=oldLines[index],left=line.length-line.trimStart().length;
        const changes=hunks.filter(hunk=>hunk.start>=offset && hunk.end<=offset+line.length)
          .map(hunk=>({...hunk,start:hunk.start-offset-left,end:hunk.end-offset-left}));
        const old=line.trim(),next=nextLines[index].trim();
        if(changes.some(hunk=>hunk.start<0 || hunk.end>old.length || hunk.text.includes('\n')))return null;
        const applied=changes.slice().reverse().reduce((text,hunk)=>text.slice(0,hunk.start)+hunk.text+text.slice(hunk.end),old);
        if(applied!==next)return null;
        result.push({before:old,after:next,hunks:changes});used+=changes.length;offset+=line.length+1;
      }
      return used===hunks.length ? result : null;
    }

    revealCoverControl(ids){
      const list = Array.isArray(ids) ? ids : [ids];
      const input = list.map(id => document.getElementById(id)).find(Boolean);
      if(!input) return;
      const button = document.querySelector('.tabBtn[data-tab="tabCover"]');
      if(button && !button.classList.contains('active')) button.click();
      const group = input.closest('details');
      if(group) group.open = true;
      requestAnimationFrame(() => {
        if(!this.host.positionSyncEnabled() || !input.isConnected) return;
        const sidebar = document.getElementById('sidebar');
        const sidebarTop = document.getElementById('sidebarTop');
        const target = input.closest('.row') || input;
        const targetRect = target.getBoundingClientRect();
        const sidebarRect = sidebar.getBoundingClientRect();
        const headerBottom = sidebarTop ? sidebarTop.getBoundingClientRect().bottom : sidebarRect.top;
        const desiredTop = Math.max(sidebarRect.top + 12, headerBottom + 20);
        if(targetRect.top < desiredTop || targetRect.bottom > sidebarRect.bottom - 12){
          sidebar.scrollTop += targetRect.top - desiredTop;
        }
        target.style.boxShadow = '0 0 0 2px var(--accent)';
        setTimeout(() => { if(target.isConnected) target.style.boxShadow = ''; }, 900);
        // URL 입력에는 setSelectionRange 메서드가 있어도 호출하면 예외가 난다.
        // 기존 글씨 편집의 선택만 유지하고 이미지 링크는 표시·강조만 한다.
        if(typeof input.selectionStart === 'number' && typeof input.setSelectionRange === 'function'){
          input.setSelectionRange(0, input.value.length);
        }
      });
    }

    revealProfileControl(id){
      const input = document.getElementById(id);
      if(!input) return;
      const coverTab = document.getElementById('tabBtnCover');
      if(coverTab && !coverTab.classList.contains('active')) coverTab.click();
      const profileGroup = document.getElementById('profileGroup');
      if(profileGroup) profileGroup.open = true;
      const extraSlot = String(id).match(/^profileExtra([3-6])/);
      const subgroupId = extraSlot ? `profileExtra${extraSlot[1]}Group` : id.startsWith('profileChar')
        ? 'profileCharGroup'
        : (id.startsWith('profileUser') ? 'profileUserGroup' : 'profileCommonGroup');
      const subgroup = document.getElementById(subgroupId);
      if(subgroup) subgroup.open = true;
      requestAnimationFrame(() => {
        if(!this.host.positionSyncEnabled() || !input.isConnected) return;
        const sidebar = document.getElementById('sidebar');
        const sidebarTop = document.getElementById('sidebarTop');
        const target = input.closest('.row') || input;
        const targetRect = target.getBoundingClientRect();
        const sidebarRect = sidebar.getBoundingClientRect();
        const headerBottom = sidebarTop ? sidebarTop.getBoundingClientRect().bottom : sidebarRect.top;
        const desiredTop = Math.max(sidebarRect.top + 12, headerBottom + 20);
        if(targetRect.top < desiredTop || targetRect.bottom > sidebarRect.bottom - 12){
          sidebar.scrollTop += targetRect.top - desiredTop;
        }
        target.style.boxShadow = '0 0 0 2px var(--accent)';
        setTimeout(() => { if(target.isConnected) target.style.boxShadow = ''; }, 900);
      });
    }

    revealCreditControl(index, field){
      const input = creditEditorInput(index, field);
      if(!input) return;
      const coverTab = document.getElementById('tabBtnCover');
      if(coverTab && !coverTab.classList.contains('active')) coverTab.click();
      const creditGroup = document.getElementById('creditGroup');
      if(creditGroup) creditGroup.open = true;
      requestAnimationFrame(() => {
        if(!this.host.positionSyncEnabled() || !input.isConnected) return;
        const sidebar = document.getElementById('sidebar');
        const sidebarTop = document.getElementById('sidebarTop');
        const row = input.closest('.creditEditorRow');
        const target = row || input;
        const targetRect = target.getBoundingClientRect();
        const sidebarRect = sidebar.getBoundingClientRect();
        const headerBottom = sidebarTop ? sidebarTop.getBoundingClientRect().bottom : sidebarRect.top;
        const desiredTop = Math.max(sidebarRect.top + 12, headerBottom + 20);
        if(targetRect.top < desiredTop || targetRect.bottom > sidebarRect.bottom - 12){
          sidebar.scrollTop += targetRect.top - desiredTop;
        }
        input.style.boxShadow = '0 0 0 2px var(--accent)';
        setTimeout(() => { if(input.isConnected) input.style.boxShadow = ''; }, 900);
      });
    }

    // 위치 맞추기가 켜져 있으면 미리보기 직접 편집도 기존 양방향 연결에 참여한다.
    // 포커스는 미리보기에 둔 채 왼쪽 탭·카드·원문 줄만 찾아 보여준다.
    syncDirectEditPosition(el, descriptor){
      if(descriptor.type === 'body' || descriptor.type === 'comment'){
        this.host.cardEditors.setActiveTextarea(descriptor.ta);
        this.host.cardEditors.syncBodyOnlyToolbarAvailability({ target:descriptor.ta });
      }
      if(!this.host.positionSyncEnabled()) return;
      if(descriptor.type === 'cover' || descriptor.type === 'footer'){
        this.revealCoverControl(descriptor.id);
        return;
      }
      if(descriptor.type === 'coverSubtitle'){
        this.revealCoverControl(descriptor.ids);
        return;
      }
      if(descriptor.type === 'profile'){
        this.revealProfileControl(descriptor.id);
        return;
      }
      if(descriptor.type === 'credit'){
        this.revealCreditControl(descriptor.index, descriptor.field);
        return;
      }
      if(descriptor.type === 'body'){
        const first = descriptor.sourceSegments?.[0];
        this.host.revealInEditor(
        descriptor.ta,
        first ? first.raw : descriptor.raw,
        first ? previewEditableText(el,true).split('\n')[0] : previewEditableText(el, true),
        0,
        first ? {start:first.start,end:first.end} : descriptor.sourceBounds,
        descriptor.segmented
        );
        return;
      }
      if(descriptor.type === 'comment'){
        this.host.revealCommentInEditor(descriptor.ta, descriptor.raw, descriptor.rawEnd);
      }
    }

    commitPreviewCoverEdit(el, descriptor, next){
      const input = document.getElementById(descriptor.id);
      if(!input) return;
      const updated = this.host.sourceMap.replaceVisibleUsingProjection(input.value, next, this.subtitleEditProjection(descriptor.id, input.value));
      if(updated === input.value) return;
      this.previewEditState.committing = true;
      this.host.snapshotCards();
      input.value = updated;
      input.dispatchEvent(new Event('input', { bubbles:true }));
      this.host.showUndoToast('미리보기에서 표지 수정.');
      this.previewEditState.committing = false;
      return;
    }

    subtitleEditProjection(id, value){
      if(id !== 'subChar' && id !== 'subUser') return this.host.sourceMap.inlineEditProjection(value);
      const settings = this.host.getSettings();
      const output = MosaicParser.outputRuleSettings(settings)[id];
      if(output === value) return this.host.sourceMap.inlineEditProjection(value);
      const masked = this.host.sourceMap.inlineEditProjection(output);
      const text = masked.replace(/\u0000/g, '');
      const start = value.indexOf(value.trim()), end = start + value.trim().length;
      return {text,map:Array(text.length).fill(start),ends:Array(text.length).fill(end)};
    }

    splitPreviewSubtitle(next, ids){
      const hasCouple = ids.includes('subChar') || ids.includes('subUser');
      const hasFree = ids.includes('logSubtitle');
      let coupleText = hasCouple ? next : '';
      let freeText = hasFree ? next : '';
      if(hasCouple && hasFree){
        // 이름 구분 기호도 ·일 수 있으므로 자유 부제 앞의 마지막 구분점을 사용한다.
        const spacedDividerAt = next.lastIndexOf(' · ');
        const dividerAt = spacedDividerAt >= 0 ? spacedDividerAt : next.lastIndexOf('·');
        if(dividerAt >= 0){
          const dividerLength = spacedDividerAt >= 0 ? 3 : 1;
          coupleText = next.slice(0, dividerAt).trim();
          freeText = next.slice(dividerAt + dividerLength).trim();
        }else{
          // 보호 기호를 우회해 ·가 사라져도 이름과 자유 부제를 한 값으로 합치지 않는다.
          const currentNames = [
            MosaicParser.outputRuleSettings(this.host.getSettings()).subChar,
            MosaicParser.outputRuleSettings(this.host.getSettings()).subUser
          ];
          const separator = MosaicState.normalizeSubtitleCoupleSeparator(document.getElementById('subtitleCoupleSeparator').value);
          coupleText = currentNames
            .filter(value => value.trim()).join(` ${separator} `);
          freeText = document.getElementById('logSubtitle').value;
        }
      }
      return { hasFree, coupleText, freeText };
    }

    readSubtitleNames(ids, values, coupleText){
      if(ids.includes('subChar') && ids.includes('subUser')){
        const separator = MosaicState.normalizeSubtitleCoupleSeparator(document.getElementById('subtitleCoupleSeparator').value);
        const divider = coupleText.match(new RegExp(`\\s+${this.host.escRe(separator)}\\s+|${this.host.escRe(separator)}`));
        if(divider){
          const at = divider.index;
          const first = coupleText.slice(0, at).trim();
          const second = coupleText.slice(at + divider[0].length).trim();
          values.subChar = first;
          values.subUser = second;
        }else{
          // 보호 기호를 우회해 구분 기호가 사라져도 두 입력값을 합치지 않는다.
          // 기존 값을 그대로 보존해 두 이름이 중복되는 회귀를 막는다.
          values.subChar = document.getElementById('subChar').value;
          values.subUser = document.getElementById('subUser').value;
        }
      }else if(ids.includes('subChar')){
        values.subChar = coupleText;
      }else if(ids.includes('subUser')){
        values.subUser = coupleText;
      }
    }

    commitPreviewSubtitleEdit(el, descriptor, next){
      const ids = descriptor.ids || [];
      const values = {};
      let { hasFree, coupleText, freeText } = this.splitPreviewSubtitle(next, ids);
      this.readSubtitleNames(ids, values, coupleText);
      if(hasFree) values.logSubtitle = freeText;
      Object.keys(values).forEach(id => {
        const input = document.getElementById(id);
        values[id] = this.host.sourceMap.replaceVisibleUsingProjection(input.value, values[id], this.subtitleEditProjection(id, input.value));
      });
      const changed = Object.entries(values).some(([id, value]) => document.getElementById(id).value !== value);
      if(!changed) return;
      this.previewEditState.committing = true;
      this.host.snapshotCards();
      Object.entries(values).forEach(([id, value]) => { document.getElementById(id).value = value; });
      const trigger = document.getElementById(Object.keys(values)[0]);
      if(trigger) trigger.dispatchEvent(new Event('input', { bubbles:true }));
      this.host.showUndoToast('미리보기에서 부제 수정.');
      this.previewEditState.committing = false;
      return;
    }

    commitPreviewInlineFieldEdit(el, descriptor, next){
      const input = document.getElementById(descriptor.id);
      if(!input) return;
      const visible = descriptor.normalizeTag ? this.host.normalizeProfileTag(next) : next;
      const maxLength = Number(input.maxLength);
      let plain = String(visible);
      if(descriptor.plainText && maxLength > 0 && plain.length > maxLength){
        plain = plain.slice(0, maxLength).replace(/[\uD800-\uDBFF]$/, '');
      }
      const updated = descriptor.plainText
        ? plain
        : this.host.sourceMap.replaceVisibleUsingProjection(
      input.value,
      visible,
      this.host.sourceMap.inlineEditProjection(input.value),
      descriptor.multiline === true
      );
      // 서식 원문을 중간에서 자르면 강조 기호나 링크가 깨진다. 제한을 넘는
      // 새 입력은 저장하지 않고, 이미 긴 구버전 값은 줄여서 고칠 수 있게 둔다.
      if(maxLength > 0 && updated.length > maxLength && updated.length > input.value.length){
        this.host.uiUpdateEffects.renderNow();
        this.host.showNoticeToast(`입력 제한(${maxLength}자)을 넘어 저장하지 않았습니다. 내용을 줄여 주세요.`);
        return;
      }
      if(updated === input.value){
        if(descriptor.plainText && plain !== String(visible)) this.host.uiUpdateEffects.renderNow();
        return;
      }
      this.previewEditState.committing = true;
      try {
        this.host.snapshotCards();
        input.value = updated;
        input.dispatchEvent(new Event('input', { bubbles:true }));
        this.host.showUndoToast(descriptor.type === 'footer' ? '미리보기에서 꼬리말 수정.' : '미리보기에서 프로필 수정.');
      } finally {
        this.previewEditState.committing = false;
      }
      return;
    }

    commitPreviewCreditEdit(el, descriptor, next){
      const input = creditEditorInput(descriptor.index, descriptor.field);
      if(!input) return;
      const updated = String(next).slice(0, Number(input.maxLength) > 0 ? Number(input.maxLength) : 500);
      const staged = el.dataset.previewCreditStaged === 'true';
      if(updated === input.value && !staged) return;
      this.previewEditState.committing = true;
      try {
        // 입력 중 이미 원본 필드에 임시 동기화했다면 그때 만든 수정 전 스냅샷을 보존한다.
        // blur에서 다시 스냅샷을 만들면 실행 취소 기준도 수정 후 값으로 덮일 수 있다.
        if(!staged) this.host.snapshotCards();
        input.value = updated;
        this.host.setCreditItems(this.host.readCreditItems(), true);
        this.host.showUndoToast(`미리보기에서 크레딧 ${descriptor.field === 'label' ? '항목명' : '내용'} 수정.`);
      } finally {
        delete el.dataset.previewCreditStaged;
        this.previewEditState.committing = false;
      }
      return;
    }

    // One commit path applies a planned source change and records its before/after state.
    applyPreviewSourceChange(ta, change){
      if(!change) return;
      this.previewEditState.committing = true;
      try {
        return this.host.applySourceChanges([{ta,...change}],change.message,{input:true,activeTextarea:ta});
      } finally { this.previewEditState.committing = false; }
    }

    commitPreviewCommentEdit(el, descriptor, next){
      const context = this.previewCommentContexts().find(ctx => ctx.commentEl.contains(el));
      if(!context || context.ta !== descriptor.ta){ this.host.uiUpdateEffects.renderNow(); return; }
      const {ta:textarea, ...source} = descriptor;
      if(textarea) this.applyPreviewSourceChange(textarea,this.host.sourceEdits.planCommentChange(textarea.value,source,next));
    }

    commitPreviewBodyEdit(el, descriptor, next){
      const context = this.previewCardContexts().find(ctx => ctx.cardEl.contains(el));
      if(!context || context.ta !== descriptor.ta
        || (descriptor.sourceValue !== undefined && descriptor.sourceValue !== descriptor.ta.value)){
        this.host.uiUpdateEffects.renderNow();
        return;
      }
      const {ta:textarea, ...source} = descriptor;
      if(!textarea) return;
      const change = this.host.sourceEdits.planBodyChange(textarea.value,source,next,{
        inlineComment:el.hasAttribute?.('data-mosaic-inline-comment'),
        dialogue:el.matches?.('[data-mosaic-dialogue="true"]'),
        settings:this.host.getSettings(),
        lineSettings:(raw,column)=>this.host.sourceMap.outputRuleLineSettings(textarea,raw,column)
      });
      this.applyPreviewSourceChange(textarea,change);
    }

    commitPreviewDirectEdit(el, descriptor){
      if(this.previewEditState.committing) return;
      const preservesLineBreaks = descriptor.type === 'body' || descriptor.type === 'comment' || descriptor.multiline === true;
      const next = previewEditableText(el, preservesLineBreaks);
      switch(descriptor.type){
        case 'cover': return this.commitPreviewCoverEdit(el, descriptor, next);
        case 'coverSubtitle': return this.commitPreviewSubtitleEdit(el, descriptor, next);
        case 'profile':
        case 'footer': return this.commitPreviewInlineFieldEdit(el, descriptor, next);
        case 'credit': return this.commitPreviewCreditEdit(el, descriptor, next);
        case 'comment': return this.commitPreviewCommentEdit(el, descriptor, next);
        default: {
          const before=descriptor.ta?.value;
          const result=this.commitPreviewBodyEdit(el, descriptor, next);
          const settings=this.host.getSettings();
          if(descriptor.ta?.value===before && descriptor.projection!==undefined && next!==descriptor.projection
            && (settings.parallelTranslationOrder==='translation' || settings.parallelTranslationBrackets==='hide')){
            this.host.uiUpdateEffects.renderNow();
            this.host.showNoticeToast('원문·번역 경계를 바꾸는 편집은 본문 입력에서 해주세요.');
          }
          return result;
        }
      }
    }

    // 문장 전체를 잡으면 Range 끝점이 부모의 자식 경계나 다음 문단의 0번 위치에
    // 걸릴 수 있다. 실제 선택된 글자로 좁히되, 다른 문단의 글자는 버리지 않고 검증한다.
    previewTextSelectionRange(range){
      if(range.collapsed || !range.intersectsNode(this.host.uiElements.preview)) return null;
      const selected = [];
      const collect = node => {
        if(!range.intersectsNode(node)) return;
        const start = range.startContainer === node ? range.startOffset : 0;
        const end = range.endContainer === node ? range.endOffset : node.nodeValue.length;
        const text = node.nodeValue.slice(start, end);
        if(!text.trim()) return;
        selected.push({
          node,
          start:start + text.length - text.trimStart().length,
          end:end - text.length + text.trimEnd().length
        });
      };
      const root = range.commonAncestorContainer;
      if(root.nodeType === Node.TEXT_NODE) collect(root);
      else{
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node;
        while((node = walker.nextNode())) collect(node);
      }
      if(!selected.length || selected.some(item => !this.host.uiElements.preview.contains(item.node))) return null;
      const editable = selected.filter(item => !item.node.parentElement.closest(
      '[data-mosaic-speaker-label="true"], [data-mosaic-generated="true"]'));
      if(!editable.length) return null;
      const normalized = range.cloneRange();
      normalized.setStart(editable[0].node, editable[0].start);
      const last = editable[editable.length - 1];
      normalized.setEnd(last.node, last.end);
      return { range:normalized, selected, text:previewRangeText(normalized).trim() };
    }

    previewSelectionDetails(el, formatNode){
      let text = '';
      let before = '';
      if(formatNode){
        text = formatNode.textContent || '';
        const prefixRange = document.createRange();
        prefixRange.selectNodeContents(el);
        try { prefixRange.setEndBefore(formatNode); } catch(error){ return null; }
        before = previewRangeText(prefixRange);
      }else{
        const selection = window.getSelection();
        if(!selection || selection.isCollapsed || !selection.rangeCount) return null;
        const picked = this.previewTextSelectionRange(selection.getRangeAt(0));
        if(!picked || picked.selected.some(item => !el.contains(item.node))) return null;
        const range = picked.range;
        text = picked.text;
        const prefixRange = range.cloneRange();
        prefixRange.selectNodeContents(el);
        prefixRange.setEnd(range.startContainer, range.startOffset);
        before = previewRangeText(prefixRange);
      }
      text = text.replace(/\u00a0/g, ' ').trim();
      if(!text) return null;
      let occurrence = 0;
      let from = 0;
      let at = before.indexOf(text, from);
      while(at !== -1){
        occurrence++;
        from = at + Math.max(1, text.length);
        at = before.indexOf(text, from);
      }
      return { text, occurrence };
    }

    applyPreviewFormatToSource(el, descriptor, fmt, details){
      if(this.previewEditState.committing || !descriptor || descriptor.type !== 'body' || !details) return false;
      if(el?.hasAttribute?.('data-mosaic-inline-comment')) return false;
      const owningContext = this.previewCardContexts().find(ctx => ctx.cardEl.contains(el));
      if(!owningContext || owningContext.ta !== descriptor.ta) return false;
      const textarea = descriptor.ta;
      const lines = textarea ? textarea.value.split('\n') : [];
      const resolved = this.host.sourceMap.descriptorSelectionSource(descriptor, details.text, details.occurrence);
      if(!resolved) return false;
      const raw = resolved.raw;
      const line = lines[raw];
      if(line === undefined) return false;
      const sourceRange = resolved.range;
      const wrap = this.FMT_WRAP[fmt];
      if(!wrap) return false;

      let { nextLine, removed } = togglePreviewFormatting(fmt, line, sourceRange, wrap);
      if(nextLine === line) return false;

      this.previewEditState.committing = true;
      try {
        this.host.snapshotCards();
        lines[raw] = nextLine;
        textarea.value = lines.join('\n');
        this.host.cardEditors.setActiveTextarea(textarea);
        textarea.dispatchEvent(new Event('input', { bubbles:true }));
        this.host.showUndoToast(`${fmt === 'bold' ? '굵게' : '강조'} 서식 ${removed ? '해제' : '적용'}.`);
      } finally {
        this.previewEditState.committing = false;
      }
      return true;
    }

    // A restored work replaces the pending preview edit. End it before changing its
    // source so blur cannot commit into the new work or reenter HTML replacement.
    discardActiveDirectEdit(){
      if(this.pendingCompositionEdit) this.pendingCompositionEdit.cancel();
      const active = document.activeElement;
      const descriptor = this.previewDirectEditDescriptors.get(active);
      if(!descriptor) return;
      if(descriptor.cancelEdit) descriptor.cancelEdit();
      descriptor.discardOnBlur = true;
      try { active.blur(); }
      finally { delete descriptor.discardOnBlur; }
    }

    // 앱이 숨겨지기 전에도 평소 blur와 같은 검증·원문 반영 경로를 사용한다.
    commitActiveDirectEdit({forceComposition = false} = {}){
      if(this.pendingCompositionEdit){
        if(!forceComposition) return false;
        this.pendingCompositionEdit.finish();
      }
      const active = document.activeElement;
      const descriptor = this.previewDirectEditDescriptors.get(active);
      if(descriptor && !descriptor.discardOnBlur){
        descriptor.forceCompositionCommit = forceComposition;
        try { active.blur(); }
        finally { delete descriptor.forceCompositionCommit; }
      }
      return !this.pendingCompositionEdit;
    }

    hasUncommittedDirectEdit(){
      if(this.previewEditState.committing) return false;
      if(this.pendingCompositionEdit) return true;
      const active = document.activeElement;
      return !!(this.previewDirectEditDescriptors.has(active)
        && (this.host.isComposing() || active.dataset.previewEditChanged === 'true'));
    }

    bindDirectFocus(el, descriptor, preservesLineBreaks, session){
      const syncChangedHighlight = () => {
        if(previewEditableText(el, preservesLineBreaks) !== session.focusValue){
          el.dataset.previewEditChanged = 'true';
        }else{
          delete el.dataset.previewEditChanged;
        }
      };
      const onFocus = () => {
        session.cancelled = false;
        session.directEnter = null;
        session.focusValue = previewEditableText(el, preservesLineBreaks);
        session.parallelSnapshot = descriptor.type==='body' ? previewParallelEditSnapshot(el) : null;
        session.parallelPastePending = false;
        delete el.dataset.previewEditChanged;
        this.syncDirectEditPosition(el, descriptor);
      };
      el.addEventListener('focus', onFocus);
      const cancelEdit = () => {
        session.cancelled = true;
        session.directEnter = null;
        clearTimeout(session.compositionCommitTimer);
        session.compositionCommitTimer = null;
        if(this.pendingCompositionEdit?.element === el) this.pendingCompositionEdit = null;
      };
      descriptor.cancelEdit = cancelEdit;
      return { syncChangedHighlight, onFocus, cancelEdit };
    }

    bindDirectComposition({ el, preservesLineBreaks, session, syncChangedHighlight, finishEdit }){
      // 한글 조합이 끝나도 누른 키의 의도를 유지한다. 후속 beforeinput으로
      // 같은 Enter를 다시 실행하거나 insertLineBreak를 Shift+Enter로 추측하지 않는다.
      const applyDirectEnter = () => {
        if(!session.directEnter || session.directEnter.handled || session.composing || this.host.isComposing()) return;
        if(!el.isConnected || document.activeElement !== el) return;
        session.directEnter.handled = true;
        if(session.directEnter.softBreak && preservesLineBreaks){
          if(insertPreviewSoftBreak(el)) syncChangedHighlight();
        }else{
          el.blur();
        }
      };
      const scheduleCompositionFinish = () => {
        clearTimeout(session.compositionCommitTimer);
        session.compositionCommitTimer = setTimeout(() => {
          session.compositionCommitTimer = null;
          if(this.pendingCompositionEdit?.element === el) finishEdit();
            else applyDirectEnter();
        }, 0);
      };
      el.addEventListener('compositionstart', () => { session.composing = true; });
      el.addEventListener('compositionend', () => {
        session.composing = false;
        if(this.pendingCompositionEdit?.element === el || (session.directEnter && !session.directEnter.handled)) scheduleCompositionFinish();
      });
      return { applyDirectEnter, scheduleCompositionFinish };
    }

    bindDirectBeforeInput(el, descriptor, session, scheduleCompositionFinish){
      el.addEventListener('beforeinput', event => {
        if(event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak'){
          event.preventDefault();
          // 키다운이 없는 가상 키보드의 Enter도 저장으로 처리한다.
          if(!session.directEnter) session.directEnter = {softBreak:false, handled:false};
          if(!session.directEnter.handled) scheduleCompositionFinish();
          return;
        }
        if(session.composing || event.isComposing || this.host.isComposing()) return;
        if(previewBoundaryDeleteBlocked(el, event.inputType || '')){
          event.preventDefault();
          return;
        }
        if(descriptor.protectedSubtitleTokens && subtitleDividerEditBlocked(el, event.inputType || '')){
          event.preventDefault();
          return;
        }
        const format = event.inputType === 'formatBold' ? 'bold'
          : (event.inputType === 'formatItalic' ? 'emphasis' : null);
        if(format){
          event.preventDefault();
          this.applyPreviewFormatToSource(el, descriptor, format, this.previewSelectionDetails(el));
          return;
        }
      });
    }

    bindDirectInput(el, descriptor, syncChangedHighlight){
      el.addEventListener('input', event => {
        if(descriptor.protectedSubtitleTokens && descriptor.protectedSubtitleTokens.some(key =>
        !el.querySelector(`[data-preview-protected-token="${key}"]`))){
          // 일부 브라우저의 편집 명령이 beforeinput을 건너뛰면 원본 필드로 즉시 복구한다.
          this.host.uiUpdateEffects.renderNow();
          return;
        }
        const format = event.inputType === 'formatBold' ? 'bold'
          : (event.inputType === 'formatItalic' ? 'emphasis' : null);
        if(format) this.applyPreviewFormatToSource(el, descriptor, format, this.previewSelectionDetails(el));
        syncChangedHighlight();
        if(descriptor.type === 'credit'){
          const input = creditEditorInput(descriptor.index, descriptor.field);
          if(!input) return;
          const staged = previewEditableText(el, false)
            .slice(0, Number(input.maxLength) > 0 ? Number(input.maxLength) : 500);
          if(staged === input.value) return;
          // 다음 크레딧 입력이 전체 항목을 직렬화하기 전에 현재 미리보기 수정값을
          // 원본 입력과 숨은 저장 필드에 함께 반영한다. 렌더는 blur까지 미뤄 포커스를 지킨다.
          if(el.dataset.previewCreditStaged !== 'true') this.host.snapshotCards();
          input.value = staged;
          this.host.setCreditItems(this.host.readCreditItems(), false);
          el.dataset.previewCreditStaged = 'true';
        }
      });
    }

    handleDirectShortcut(el, descriptor, session, e){
      const shortcut = (e.metaKey || e.ctrlKey) && !e.altKey ? e.key.toLowerCase() : '';
      if(shortcut === 'b' || shortcut === 'i'){
        e.preventDefault();
        if(descriptor.type === 'body'){
          const format = shortcut === 'b' ? 'bold' : 'emphasis';
          const button = document.querySelector(`#selToolbar button[data-fmt="${format}"]`);
          if(this.previewEditState.selection && button) button.click();
        }
        return;
      }
      if(e.key === 'Escape'){
        e.preventDefault();
        session.cancelled = true;
        if(descriptor.type === 'credit' && el.dataset.previewCreditStaged === 'true'){
          const input = creditEditorInput(descriptor.index, descriptor.field);
          if(input){
            input.value = session.focusValue;
            this.host.setCreditItems(this.host.readCreditItems(), false);
          }
          delete el.dataset.previewCreditStaged;
          this.host.discardUndoSnapshot();
        }
        el.blur();
        this.host.uiUpdateEffects.renderNow();
      }
    }

    bindDirectKeys({ el, descriptor, session, applyDirectEnter, scheduleCompositionFinish }){
      el.addEventListener('keydown', event => {
        // 일부 한글 IME는 key=Process·keyCode=229로 보내므로 실제 Enter 코드도 확인한다.
        if(event.key === 'Enter' || event.code === 'Enter' || event.code === 'NumpadEnter'){
          session.directEnter = {softBreak:!!event.shiftKey, handled:false};
          if(session.composing || event.isComposing || event.keyCode === 229 || this.host.isComposing()){
            scheduleCompositionFinish();
            return;
          }
          event.preventDefault();
          applyDirectEnter();
          return;
        }
        if(session.directEnter?.handled) session.directEnter = null;
        if(session.composing || event.isComposing || event.keyCode === 229 || this.host.isComposing()) return;
        if(event.key === 'Backspace' || event.key === 'Delete'){
          const inputType = event.key === 'Backspace' ? 'deleteContentBackward' : 'deleteContentForward';
          if(previewBoundaryDeleteBlocked(el, inputType)){
            event.preventDefault();
            return;
          }
        }
        this.handleDirectShortcut(el, descriptor, session, event);
      });
    }

    finishDirectEdit(el, descriptor, preservesLineBreaks, session){
      session.directEnter = null;
      clearTimeout(session.compositionCommitTimer);
      session.compositionCommitTimer = null;
      if(this.pendingCompositionEdit?.element === el) this.pendingCompositionEdit = null;
      try {
        if(session.cancelled || descriptor.discardOnBlur || !el.isConnected) return;
        const editHints=session.parallelSnapshot ? this.previewParallelEditHints(el,session.parallelSnapshot) : null;
        if(session.parallelPastePending && !editHints && session.parallelSnapshot.anchors.some(anchor=>!el.contains(anchor.node))){
          // 구획 자체가 지워져 재연결도 실패하면 원문·번역 위치를 문자열로 추측하지 않는다.
          this.host.uiUpdateEffects.renderNow();
          this.host.showNoticeToast('원문·번역 구획이 사라져 저장하지 않았습니다. 다시 붙여넣거나 본문 입력에서 수정해 주세요.');
          return;
        }
        // 클릭·선택·위치 연동만으로는 원문을 다시 쓰지 않는다. 실제 입력이나 삭제로
        // 보이는 내용이 달라진 경우에만 저장해 문장 복제와 잘못된 덮어쓰기를 막는다.
        if(previewEditableText(el, preservesLineBreaks) === session.focusValue && !editHints?.some(hint=>hint.hunks.length)){
          if(descriptor.type === 'credit' && el.dataset.previewCreditStaged === 'true') this.host.discardUndoSnapshot();
          delete el.dataset.previewCreditStaged;
          delete el.dataset.previewEditChanged;
          return;
        }
        descriptor.parallelEditHints = editHints;
        try{this.commitPreviewDirectEdit(el, descriptor);}
        finally{delete descriptor.parallelEditHints;}
        delete el.dataset.previewEditChanged;
      } finally { this.host.resumeDeferredRender(); }
    }

    observeDirectFormatting(el, descriptor, session){

      // 일부 브라우저의 선택 메뉴는 beforeinput/input 없이 DOM 태그만 삽입한다.
      // 새로 생긴 서식 요소를 감시해 같은 원문 변환 경로로 보낸다.
      if(descriptor.type === 'body' && typeof MutationObserver === 'function'){
        const knownNodes = new WeakSet([el, ...el.querySelectorAll('*')]);
        const observer = new MutationObserver(() => {
          if(this.previewEditState.committing || session.composing || this.host.isComposing() || !el.isConnected) return;
          const candidates = Array.from(el.querySelectorAll('b, strong, i, em, span[style]'));
          const added = candidates.find(node => !knownNodes.has(node));
          candidates.forEach(node => knownNodes.add(node));
          if(!added) return;
          const tag = added.tagName;
          const weight = (added.style && added.style.fontWeight) || '';
          const italic = (added.style && added.style.fontStyle) === 'italic';
          const format = (tag === 'B' || tag === 'STRONG' || /^(?:bold|[7-9]00)$/.test(weight))
            ? 'bold'
            : ((tag === 'I' || tag === 'EM' || italic) ? 'emphasis' : null);
          if(format) this.applyPreviewFormatToSource(el, descriptor, format, this.previewSelectionDetails(el, added));
        });
        observer.observe(el, { childList:true, subtree:true, attributes:true, attributeFilter:['style'] });
      }
    }

    startDirectEditing(el, descriptor, preservesLineBreaks){
      const owner = this;
      const session = { cancelled:false,
        composing:false,
        compositionCommitTimer:null,
        focusValue:'',
        parallelSnapshot:null,
        parallelPastePending:false,
      directEnter:null };
      const { syncChangedHighlight, onFocus, cancelEdit } = this.bindDirectFocus(el, descriptor, preservesLineBreaks, session);
      const { applyDirectEnter, scheduleCompositionFinish } = this.bindDirectComposition({ el, preservesLineBreaks, session, syncChangedHighlight, finishEdit });
      this.bindDirectBeforeInput(el, descriptor, session, scheduleCompositionFinish);
      bindDirectClipboard(el, descriptor, preservesLineBreaks, session);
      this.bindDirectInput(el, descriptor, syncChangedHighlight);
      this.bindDirectKeys({ el, descriptor, session, applyDirectEnter, scheduleCompositionFinish });
      function finishEdit(){
        owner.finishDirectEdit(el, descriptor, preservesLineBreaks, session);
      }
      el.addEventListener('blur', () => {
        if(session.cancelled || descriptor.discardOnBlur) return;
        if(session.composing && !descriptor.forceCompositionCommit){
          this.pendingCompositionEdit = {element:el, finish:finishEdit, cancel:cancelEdit};
          return;
        }
        finishEdit();
      });
      this.observeDirectFormatting(el, descriptor, session);
      onFocus();
    }

    enablePreviewDirectEditor(el, descriptor, label){
      if(!el) return;
      if(el.dataset.previewDirectEdit === 'true'){
        const current = this.previewDirectEditDescriptors.get(el);
        if(current) Object.assign(current, descriptor);
        return;
      }
      const preservesLineBreaks = descriptor.type === 'body' || descriptor.type === 'comment' || descriptor.multiline === true;
      el.dataset.previewDirectEdit = 'true';
      el.dataset.previewEditType = descriptor.type;
      this.previewDirectEditDescriptors.set(el, descriptor);
      el.setAttribute('contenteditable', 'plaintext-only');
      el.setAttribute('role', 'textbox');
      el.setAttribute('aria-label', label);
      el.setAttribute('title', preservesLineBreaks
        ? '미리보기에서 수정 · Enter 저장 · Shift+Enter 같은 문단 줄바꿈 · Esc 취소'
        : '미리보기에서 수정 · Enter 저장 · Esc 취소');
      // 미리보기는 교정 화면이 아니므로 브라우저·확장 프로그램의 빨간 맞춤법 밑줄을 표시하지 않는다.
      el.spellcheck = false;
      el.setAttribute('spellcheck', 'false');
      el.setAttribute('autocorrect', 'off');
      el.setAttribute('autocapitalize', 'off');
      el.setAttribute('data-gramm', 'false');
      el.setAttribute('data-gramm_editor', 'false');
      el.setAttribute('data-enable-grammarly', 'false');
      el.querySelectorAll('[data-mosaic-speaker-label="true"], [data-mosaic-generated="true"]')
        .forEach(node => node.setAttribute('contenteditable', 'false'));
      if(descriptor.protectedSubtitleTokens) protectPreviewSubtitleDividers(el, descriptor.protectedSubtitleTokens);

      el.addEventListener('focus', () => {
        this.startDirectEditing(el, descriptor, preservesLineBreaks);
      }, {once:true, capture:true});
    }

    // 소제목을 한 번 클릭하면 # 단계 선택 메뉴를 연다.
    bindHeadingLevelInteraction(block, ctx){
      if(!block || block.dataset.mosaicHeadingLevelBound === 'true') return;
      block.dataset.mosaicHeadingLevelBound = 'true';
      block.title = '클릭해서 # 단계 변경 · 글자는 미리보기에서 직접 수정';
      block.addEventListener('click', () => {
        if(block.isConnected) this.showBlockToolbar(ctx);
      });
      block.addEventListener('contextmenu', event => event.preventDefault());
    }

    PROFILE_DIRECT_EDIT_LABELS = Object.freeze({
      profileCharRole:'BOT 라벨 수정',
      profileCharName:'BOT 이름 수정',
      profileCharDesc:'BOT 소개 수정',
      profileUserRole:'USER 라벨 수정',
      profileUserName:'USER 이름 수정',
      profileUserDesc:'USER 소개 수정',
      profileRelationshipHeading:'관계 라벨 수정',
      profileSituationHeading:'상황 라벨 수정',
      profileRelationship1:'관계·키워드 1 수정',
      profileRelationship2:'관계·키워드 2 수정',
      profileRelationship3:'관계·키워드 3 수정',
      profileSituation:'상황·요약 수정'
    });

    // 대표 이미지와 사진 배경 표제의 빈 부분은 같은 이미지 URL 설정으로 연결한다.
    // 글씨 영역은 기존 직접 편집이 담당하며, 이 탐색 속성은 미리보기 DOM에만 붙인다.
    decoratePreviewCoverImageNavigation(){
      if(!this.previewEditState.ready) return;
      const { image, title } = this.host.previewParts();
      const targets = [image, title && title.hasAttribute('data-mosaic-image-background') ? title : null];
      targets.filter(Boolean).forEach(target => {
        if(target.dataset.previewCoverImageNavigation === 'true') return;
        target.dataset.previewCoverImageNavigation = 'true';
        target.tabIndex = 0;
        target.setAttribute('role', 'button');
        target.setAttribute('aria-label', '대표 이미지 URL 설정으로 이동');
        target.title = '클릭하면 대표 이미지 URL 설정으로 이동';
        target.style.cursor = 'pointer';
        const reveal = event => {
          if(event.target.closest('[data-preview-direct-edit="true"]')) return;
          if(this.host.positionSyncEnabled() && target.isConnected) this.revealCoverControl('imgUrl');
        };
        target.addEventListener('click', reveal);
        target.addEventListener('keydown', event => {
          // 표제 글씨에서 Enter 저장·Space 입력이 부모의 버튼 동작으로 번지지 않게 한다.
          if(event.target !== target || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          reveal(event);
        });
      });
    }

    decorateProfileNames(profile){
      profile.querySelectorAll('[data-mosaic-profile-field]').forEach(field => {
        const id = field.dataset.mosaicProfileField;
        const input = document.getElementById(id);
        if(!input) return;
        const isTag = /(?:Tag|Relationship)\d$/.test(id);
        const multiline = input.tagName === 'TEXTAREA';
        this.enablePreviewDirectEditor(field, {
          type:'profile',
          id,
          plainText:/Role$/.test(id) || id === 'profileRelationshipHeading' || id === 'profileSituationHeading',
          multiline,
          normalizeTag:isTag
        }, this.PROFILE_DIRECT_EDIT_LABELS[id] || (isTag ? '프로필 태그 수정' : '프로필 내용 수정'));
        // 이름에 연결 URL이 있어도 미리보기에서는 편집을 우선하고 페이지를 이탈하지 않는다.
        field.querySelectorAll('a').forEach(link => {
          link.removeAttribute('href');
          link.removeAttribute('target');
          link.tabIndex = -1;
          link.addEventListener('click', event => event.preventDefault());
        });
      });

    }

    decorateProfileFields(profile){
      profile.querySelectorAll('[data-mosaic-profile-image-field]').forEach(image => {
        const id = image.dataset.mosaicProfileImageField;
        image.removeAttribute('aria-hidden');
        image.tabIndex = 0;
        image.setAttribute('role', 'button');
        image.setAttribute('aria-label', '왼쪽의 프로필 이미지 설정으로 이동');
        image.title = '클릭하면 왼쪽의 프로필 이미지 설정으로 이동';
        image.style.cursor = 'pointer';
        const reveal = event => {
          if(event?.target.closest('[data-mosaic-profile-field]')) return;
          if(this.host.positionSyncEnabled()) this.revealProfileControl(id);
        };
        image.addEventListener('click', reveal);
        image.addEventListener('keydown', event => {
          if(event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          reveal(event);
        });
      });

      // 역할명이나 카드의 빈 부분을 눌러도 해당 BOT/USER 설정 묶음을 찾을 수 있게 한다.
    }

    decoratePreviewProfileEditors(){
      if(!this.previewEditState.ready) return;
      const profile = this.host.previewParts().profile;
      if(!profile) return;
      this.decorateProfileNames(profile);
      this.decorateProfileFields(profile);
      profile.querySelectorAll('[data-mosaic-profile-role]').forEach(item => {
        item.addEventListener('click', event => {
          if(event.target.closest('[data-mosaic-profile-field], [data-mosaic-profile-image-field]')) return;
          const role = item.dataset.mosaicProfileRole;
          const id = /^extra[3-5]$/.test(role) ? `profileExtra${role.slice(-1)}Name`
            : role === 'user' ? 'profileUserName' : 'profileCharName';
          if(this.host.positionSyncEnabled()) this.revealProfileControl(id);
        });
      });
    }

    // 표시된 작성자 이름만 편집한다. 도구 링크·©와 꼬리말 여백은 편집 영역에서 제외한다.
    decoratePreviewFooterEditor(){
      if(!this.previewEditState.ready) return;
      const footer = this.host.uiElements.preview.querySelector('[data-mosaic-footer="true"]');
      if(!footer) return;
      // 게시용 링크는 유지하고, 미리보기 DOM에서만 도구 링크의 이동을 막는다.
      const toolLink = footer.querySelector(':scope > a');
      if(toolLink){
        toolLink.removeAttribute('href');
        toolLink.removeAttribute('target');
        toolLink.tabIndex = -1;
      }
      if(footer.querySelector('[data-preview-footer-field]')) return;
      const author = footer.querySelector('[data-mosaic-footer-author="true"]');
      if(!author) return;
      const field = document.createElement('span');
      field.dataset.previewFooterField = 'footerAuthor';
      const prefix = author.firstChild;
      if(prefix?.nodeType === Node.TEXT_NODE && prefix.data.startsWith('©')) prefix.deleteData(0, 1);
      while(author.firstChild) field.append(author.firstChild);
      author.append(document.createTextNode('©'), field);
      const syncEmptyState = () => {
        const empty = !previewEditableText(field, false);
        field.dataset.previewFooterEmpty = String(empty);
      };
      syncEmptyState();
      field.addEventListener('input', syncEmptyState);
      this.enablePreviewDirectEditor(field, { type:'footer', id:'footerAuthor' }, '꼬리말 작성자 수정');
      field.querySelectorAll('a').forEach(link => {
        link.removeAttribute('href');
        link.removeAttribute('target');
        link.tabIndex = -1;
        link.addEventListener('click', event => event.preventDefault());
      });
    }

    decoratePreviewCreditEditors(){
      if(!this.previewEditState.ready) return;
      const credit = this.host.previewParts().credit;
      if(!credit) return;
      const fields = Array.from(credit.querySelectorAll('[data-mosaic-credit-index][data-mosaic-credit-field]'));
      fields.forEach(field => {
        const index = Number(field.dataset.mosaicCreditIndex);
        const fieldName = field.dataset.mosaicCreditField;
        if(!Number.isInteger(index) || !['label','value'].includes(fieldName)) return;
        if(!creditEditorInput(index, fieldName)) return;
        this.enablePreviewDirectEditor(field, {
          type:'credit',
          index,
          field:fieldName
        }, `크레딧 ${index + 1} ${fieldName === 'label' ? '항목명' : '내용'} 수정`);
        // 연결 URL은 왼쪽에서 관리하고, 미리보기에서는 항목 내용 편집을 우선한다.
        field.querySelectorAll('a').forEach(link => {
          link.removeAttribute('href');
          link.removeAttribute('target');
          link.tabIndex = -1;
          link.addEventListener('click', event => event.preventDefault());
        });
      });

      // 항목의 여백을 눌러도 대응하는 왼쪽 입력 묶음을 찾을 수 있게 한다.
      credit.addEventListener('click', event => {
        if(event.target.closest('[data-mosaic-credit-index][data-mosaic-credit-field]')) return;
        if(!this.host.positionSyncEnabled()) return;
        const row = event.target.closest('[data-mosaic-credit-row]');
        const divider = event.target.closest('[data-mosaic-credit-divider-before]');
        const index = divider
          ? Number(divider.dataset.mosaicCreditDividerBefore)
          : (row ? Number(row.dataset.mosaicCreditRow) : Number(fields[0] && fields[0].dataset.mosaicCreditIndex));
        if(Number.isInteger(index)) this.revealCreditControl(index, 'label');
      });
    }

    decoratePreviewTitle(){
      const title = this.host.previewParts().title;
      if(title){
        const settings = this.host.getSettings();
        const rows = [];
        if((settings.logNumber || '').trim()) rows.push({ id:'logNumber', label:'표지 메모 수정' });
        if((settings.logTitle || '').trim()) rows.push({ id:'logTitle', label:'표지 제목 수정' });
        const subIds = ['subChar','subUser','logSubtitle'].filter(id => (settings[id] || '').trim());
        if(subIds.length === 1) rows.push({ id:subIds[0], label:'표지 부제 수정' });
        else if(subIds.length > 1) rows.push({ type:'coverSubtitle', ids:subIds, label:'표지 부제 수정' });
        // 사진을 표제 배경으로 쓰면 문단이 가운데 정렬용 div 두 겹 안에 들어간다.
        const paragraphs = Array.from(title.querySelectorAll('p'));
        rows.forEach((row, index) => {
          const descriptor = row.type === 'coverSubtitle'
            ? {
            type:'coverSubtitle',
            ids:row.ids,
            protectedSubtitleTokens:[
              ...(row.ids.includes('subChar') && row.ids.includes('subUser') ? ['subtitle-couple-divider'] : []),
              ...(row.ids.includes('logSubtitle') && (row.ids.includes('subChar') || row.ids.includes('subUser'))
                ? ['subtitle-free-divider'] : [])
            ]
          }
            : { type:'cover', id:row.id };
          this.enablePreviewDirectEditor(paragraphs[index], descriptor, row.label);
        });
      }

      // 현재 탭이나 마지막으로 선택한 카드와 관계없이, 출력 중인 모든 카드의 원문을 연결한다.
    }

    bindEditableHeadings(ctx, sourceLines, block, entry){
      if(block.matches('[data-mosaic-quote="true"]')){
        block.querySelectorAll('[data-mosaic-quote-heading]').forEach(heading => {
          const raw = entry.raw + Number(heading.dataset.mosaicQuoteLine || 0);
          const source = sourceLines[raw] || '';
          if(!/^\s*(?:\[C\]\s*)?(?:>(?!>)\s*(?:\[C\]\s*)?)?#{1,4}\s+/.test(source)) return;
          this.bindHeadingLevelInteraction(heading, {
            block:heading, ta:ctx.ta, raw, type:'heading',
            level:Number(heading.dataset.mosaicQuoteHeading)
          });
        });
      }
      const sourceLine = (sourceLines[entry.raw] || '').trim();
      const headingMatch = sourceLine.match(/^(?:\[C\]\s*)?(?:\[접기\s+)?(#{1,4})\s+/i);
      if(headingMatch){
        this.bindHeadingLevelInteraction(block, {
          block,
          ta:ctx.ta,
          raw:entry.raw,
          type:'heading',
          level:headingMatch[1].length
        });
      }
    }

    decoratePreviewBody(){
      this.previewCardContexts().forEach(ctx => {
        const blocks = previewSourceBlocks(ctx.cardEl);
        const entries = this.host.sourceMap.sourceDisplayEntries(ctx.ta);
        const sourceLines = this.host.sourceMap.editorTextSnapshot(ctx.ta).lines;
        if(blocks.length !== entries.length) return;
        blocks.forEach((block, index) => {
          const entry = entries[index];
          if(previewSourceMatches(block, entry)){
            // 분할된 출력 조각은 원문 속 정확한 범위를 찾았을 때만 직접 편집을 허용한다.
            // 범위를 모르는 상태에서 줄 전체를 덮어쓰면 인접 문장이 복제될 수 있다.
            if(entry.segmented && !entry.sourceBounds && !entry.sourceSegments?.length) return;
            this.enablePreviewDirectEditor(block, this.host.sourceMap.bodyEditDescriptor(ctx.ta,entry), '본문 문단 수정');
            // 인용 전체는 하나의 원문 문단으로 유지하고 내부 소제목만 기존 단계 메뉴에 연결한다.
            this.bindEditableHeadings(ctx, sourceLines, block, entry);
          }
        });

      });
    }

    decoratePreviewDirectEditors(){
      if(!this.previewEditState.ready) return;
      this.decoratePreviewTitle();
      this.decoratePreviewBody();

      // 코멘트도 미리보기 문단을 원문 범위와 연결해 직접 수정한다. 본문 서식·문법
      // 도구는 연결하지 않으며, 편집 속성은 복사 HTML이 아닌 미리보기 DOM에만 붙는다.
      this.previewCommentContexts().forEach(ctx => {
        (commentRenderedEntries(ctx) || []).forEach(({entry, block}) => {
          if(entry.image || block.tagName !== 'P') return;
          this.enablePreviewDirectEditor(block, {
            type:'comment',
            ta:ctx.ta,
            raw:entry.raw,
            rawEnd:entry.rawEnd
          }, '코멘트 문단 수정');
        });
      });
    }

    // 미리보기의 카드 제목을 누르면 왼쪽의 원본 카드 편집기를 보여준다.
    // summary의 기본 접기/펼치기 동작은 막지 않으며, 미리보기 쪽 포커스도 빼앗지 않는다.
    revealPreviewCardTitleEditor(ctx){
      if(!this.host.positionSyncEnabled() || !ctx || !ctx.ed) return;
      const editor = ctx.ed;
      const textarea = ctx.ta;
      const bodyTab = document.getElementById('tabBtnBody');
      if(bodyTab && !bodyTab.classList.contains('active')) bodyTab.click();
      this.host.ensureBodyInputGroupOpen();
      if(editor.classList.contains('isCollapsed')){
        const collapse = editor.querySelector('.collapseCtl');
        if(collapse) collapse.click();
      }
      if(textarea){
        this.host.cardEditors.setActiveTextarea(textarea);
        this.host.cardEditors.syncBodyOnlyToolbarAvailability({ target:textarea });
      }
      requestAnimationFrame(() => {
        if(!this.host.positionSyncEnabled() || !editor.isConnected) return;
        this.host.scrollCardIntoSidebar(editor);
        editor.style.boxShadow = '0 0 0 2px var(--accent)';
        setTimeout(() => {
          if(editor.isConnected) editor.style.boxShadow = '';
        }, 900);
      });
    }

    decoratePreviewCardTitlePositionLinks(){
      this.previewCardContexts().forEach(ctx => {
        const titleEl = ctx.cardEl.tagName === 'DETAILS'
          ? ctx.cardEl.querySelector(':scope > summary')
          : ctx.cardEl.querySelector(':scope > [data-mosaic-card-title="true"]');
        if(!titleEl) return;
        titleEl.dataset.mosaicCardTitlePositionLink = 'true';
        titleEl.title = '클릭하면 왼쪽의 해당 카드로 이동';
        const activate = event => {
          if(event.target.closest('a, button, input, select, textarea')) return;
          this.revealPreviewCardTitleEditor(ctx);
        };
        titleEl.addEventListener('click', activate);
        // summary는 자체 키보드 동작을 유지하고, 일반 카드 제목에만 같은 접근성을 더한다.
        if(titleEl.tagName !== 'SUMMARY'){
          titleEl.tabIndex = 0;
          titleEl.setAttribute('role', 'button');
          titleEl.setAttribute('aria-label', '왼쪽의 해당 카드로 이동');
          titleEl.addEventListener('keydown', event => {
            if(event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            this.revealPreviewCardTitleEditor(ctx);
          });
        }
      });
    }

    readPreviewSelection(){
      const selection = window.getSelection();
      if(!selection || selection.isCollapsed || !selection.rangeCount)return null;
      const picked = this.previewTextSelectionRange(selection.getRangeAt(0));
      if(!picked || !picked.text)return null;
      const { range, text } = picked;
      const directEditor = range.startContainer.parentElement.closest('[data-preview-direct-edit="true"]');
      const directDescriptor = directEditor ? this.previewDirectEditDescriptors.get(directEditor) : null;
      // 직접 편집 본문은 렌더 순서를 다시 추정하지 않고, 편집 요소에 저장한 정확한 카드·원문 줄을 사용한다.
      const src = directDescriptor && directDescriptor.type === 'body'
        ? { ta:directDescriptor.ta, raw:directDescriptor.raw, block:directEditor }
        : this.findBlockSource(range.startContainer);
      if(!src || picked.selected.some(item => !src.block.contains(item.node)))return null;
      if(src.block.hasAttribute('data-mosaic-inline-comment'))return null;
      // 블록 안에서 선택 앞쪽 글자 수를 세어, 같은 글자가 여러 번 나올 때 몇 번째인지 판별
      const occurrence = selectionOccurrence(range, text, src);
      const active = {};
      Object.keys(this.FMT_TAG).forEach(fmt => {
        const element = activeFormatEl(range.startContainer, this.FMT_TAG[fmt], src.block);
        active[fmt] = element && element.contains(range.endContainer) ? element.textContent : null;
      });
      const sourceDescriptor = directDescriptor && directDescriptor.type === 'body'
        ? directDescriptor
        : src;
      const resolved = this.host.sourceMap.descriptorSelectionSource(sourceDescriptor, text, occurrence);
      if(!resolved)return null;
      // [BR] 문단의 가운데 정렬은 결합 문단 전체를 제어하므로 첫 원문 줄을 기준으로 한다.
      const centerRaw = sourceDescriptor.softBreak ? sourceDescriptor.raw : resolved.raw;
      const centerLine = src.ta.value.split('\n')[centerRaw] || '';
      active.center = this.CENTER_RE.test(centerLine) ? 'on' : null;

      return {ta:src.ta, raw:resolved.raw, centerRaw, text, occurrence, active,
        sourceRange:resolved.range, sourceValue:src.ta.value, range, block:src.block,
      sourceOccurrence:resolved.occurrence, sourceBounds:resolved.sourceBounds, segmented:resolved.segmented};
    }

    syncPreviewSelection(reveal = false){
      if(this.previewEditState.drag) return false;
      const picked = this.readPreviewSelection();
      if(!picked){
        // 키보드로 도구 버튼에 포커스를 옮긴 경우에는 직전 선택을 유지한다.
        const previous = this.previewEditState.selection;
        if(document.activeElement?.closest('#selToolbar') && window.getSelection()?.isCollapsed
            && previous?.ta.isConnected && previous.ta.value === previous.sourceValue) return true;
        this.hideSelToolbar();
        return false;
      }
      const {range,block,...selection} = picked;
      const focused = document.activeElement;
      if(focused?.closest('#sidebar')) focused.blur();
      if(!block.isConnected || selection.ta.value !== selection.sourceValue){ this.hideSelToolbar(); return false; }
      document.body.classList.remove('sidebarFieldActive');
      this.previewEditState.selection = selection;
      if(reveal && this.host.positionSyncEnabled()) this.host.revealInEditor(
      selection.ta, selection.raw, selection.text, selection.sourceOccurrence,
      selection.sourceBounds, selection.segmented
      );
      const bar = document.getElementById('selToolbar');
      this.syncSelectionOutputRuleActions(range,block);
      bar.querySelectorAll('button').forEach(button => {
        button.classList.toggle('active', !!selection.active[button.dataset.fmt]);
      });
      const bounds = range.getBoundingClientRect();
      bar.style.display = 'flex';
      const toolbarWidth = bar.offsetWidth || 100;
      bar.style.left = Math.max(8, Math.min(window.innerWidth - toolbarWidth - 8, bounds.left + bounds.width / 2 - toolbarWidth / 2)) + 'px';
      const above = bounds.top - bar.offsetHeight - 8;
      const vertical = above > 8 ? above : bounds.bottom + 8;
      bar.style.top = Math.max(8, Math.min(window.innerHeight - bar.offsetHeight - 8, vertical)) + 'px';
      return true;
    }

    schedulePreviewSelection(reveal = false){
      if(this.previewEditState.drag || this.previewEditState.selectionMouseDown) return;
      this.previewEditState.selectionReveal = this.previewEditState.selectionReveal || reveal;
      if(this.previewEditState.selectionTimer !== null) return;
      this.previewEditState.selectionTimer = setTimeout(() => {
        this.previewEditState.selectionTimer = null;
        const reveal = this.previewEditState.selectionReveal;
        this.previewEditState.selectionReveal = false;
        this.syncPreviewSelection(reveal);
      }, 0);
    }

    syncSelectionForAction(){
      const previous = this.previewEditState.selection;
      if(!previous?.ta.isConnected || previous.ta.value !== previous.sourceValue){
        this.hideSelToolbar();
        return false;
      }
      return this.syncPreviewSelection();
    }

    selectionFormatActions(ta, raw, lines){
      const fail = (msg) => {
        const status = document.getElementById('copyStatus');
        status.textContent = msg;
        setTimeout(() => { status.textContent = ''; }, 3500);
        this.hideSelToolbar();
      };
      const finish = (newLine, label, targetRaw = raw) => {
        // 미리보기를 다시 그릴 때 기존 contenteditable이 blur되며 평문을 재저장하면
        // 방금 넣은 **...** / *...* 마커가 지워진다. 서식 작업 동안 blur 저장을 잠근다.
        this.previewEditState.committing = true;
        try {
          this.host.snapshotCards();
          lines[targetRaw] = newLine;
          ta.value = lines.join('\n');
          this.hideSelToolbar();
          window.getSelection().removeAllRanges();
          this.host.uiUpdateEffects.committedChange();
          this.host.showUndoToast(label);
        } finally {
          this.previewEditState.committing = false;
        }
      };
      return { fail, finish };
    }

    toggleSelectionCenter(centerRaw, active, lines, finish){
      const centerLine = lines[centerRaw];
      if(centerLine === undefined){ this.hideSelToolbar(); return; }
      let newLine;
      if(active.center){
        newLine = centerLine.replace(this.CENTER_RE, (m, q) => (q || ''));
        return finish(newLine, '가운데 정렬 해제.', centerRaw);
      }
      const qm = centerLine.match(/^>(?!>)\s?/);
      newLine = qm ? qm[0] + '[C] ' + centerLine.slice(qm[0].length) : '[C] ' + centerLine;
      return finish(newLine, '가운데 정렬 적용.', centerRaw);
    }

    removeSelectionFormat({ ta, raw, text, occurrence, active, capturedRange, fmt, line, fail, finish, name }){
      const targetPlain = active[fmt];
      let found = null;
      const sourceRange = capturedRange || this.host.sourceMap.findSourceRange(line, text, occurrence, false, this.host.sourceMap.outputRuleLineSettings(ta,raw));
      for(const m of MosaicParser.formatMatches(fmt, line)){
        const containsSelection = sourceRange && sourceRange.start >= m.index && sourceRange.end <= m.index + m[0].length;
        const content = MosaicParser.formatMatchContent(fmt,m);
        const contentOffset = m.index+m[0].indexOf(content);
        if(containsSelection && this.host.sourceMap.comparableFormattedText(MosaicParser.applyOutputTextRules(content, this.host.sourceMap.outputRuleLineSettings(ta,raw,contentOffset))) === this.host.sourceMap.comparableFormattedText(targetPlain)){
          found = m;
          break;
        }
      }
      if(!found) return fail(`${name} 서식을 찾지 못함. 본문에서 직접 삭제.`);
      const newLine = line.slice(0, found.index) + MosaicParser.formatMatchContent(fmt, found) + line.slice(found.index + found[0].length);
      return finish(newLine, `${name} 서식 해제.`);
    }

    bindSelectionFormatButtons(){
      document.querySelectorAll('#selToolbar button[data-fmt]').forEach(btn => {
        btn.addEventListener('mousedown', (event) => event.preventDefault());
        btn.addEventListener('click', () => {
          if(!this.syncSelectionForAction()) return;
          const { ta:textarea, raw, centerRaw = raw, text, occurrence, active, sourceRange:capturedRange } = this.previewEditState.selection;
          const format = btn.dataset.fmt;
          const wrap = this.FMT_WRAP[format];
          const lines = textarea.value.split('\n');
          const line = lines[raw];
          if(line === undefined){ this.hideSelToolbar(); return; }

          const { fail, finish } = this.selectionFormatActions(textarea, raw, lines);
          const name = { bold: '굵게', emphasis: '강조', center: '가운데 정렬' }[format];

          // 가운데 정렬: 줄 단위로 [C] 붙이기/떼기 (인용 `> ` 뒤에 삽입)
          if(format === 'center'){
            return this.toggleSelectionCenter(centerRaw, active, lines, finish);
          }

          // 이미 서식이 걸린 부분 → 해제
          if(active[format]){
            return this.removeSelectionFormat({ ta:textarea, raw, text, occurrence, active, capturedRange, fmt:format, line, fail, finish, name });
          }

          // 원본 줄에서 같은 글자의 occurrence번째 위치를 찾음 (마커가 섞여 있으면 실패할 수 있음)
          const sourceRange = capturedRange || this.host.sourceMap.findSourceRange(line, text, occurrence, false, this.host.sourceMap.outputRuleLineSettings(textarea,raw));
          if(!sourceRange) return fail('선택한 글자의 원문 위치를 확인하지 못함.');
          const selectedSource = line.slice(sourceRange.start, sourceRange.end);

          finish(line.slice(0, sourceRange.start) + wrap + selectedSource + wrap + line.slice(sourceRange.end), `${name} 서식 적용.`);
        });
      });
    }

    bindPreviewSelectionEvents(){
      this.host.bindUIFeatureEvents('preview-selection', () => {
        const inToolbar = target => target.closest?.('#selToolbar, #blockToolbar, #outputRulePopover, .previewRuleDeletion');
        document.addEventListener('pointerdown', event => {
          this.previewEditState.selectionPointerType = event.pointerType;
          if(inToolbar(event.target)) return;
          this.previewEditState.selectionMouseDown = event.pointerType === 'mouse';
        });
        document.addEventListener('pointerup', event => {
          this.previewEditState.selectionMouseDown = false;
          if(event.pointerType !== 'mouse' && !inToolbar(event.target)) this.schedulePreviewSelection();
        });
        document.addEventListener('pointercancel', () => { this.previewEditState.selectionMouseDown = false; });
        document.addEventListener('selectionchange', () => this.schedulePreviewSelection());
        document.addEventListener('touchend', event => {
          if(!inToolbar(event.target)) this.schedulePreviewSelection();
        }, {passive:true});
        document.addEventListener('mouseup', event => {
          this.previewEditState.selectionMouseDown = false;
          if(!inToolbar(event.target)) this.schedulePreviewSelection(this.previewEditState.selectionPointerType === 'mouse');
        });
        // 터치에서도 클릭은 유지하고 버튼 포커스 이동으로 선택이 풀리는 것만 막는다.
        document.getElementById('selToolbar').addEventListener('pointerdown', event => {
          if(event.target.closest('button')) event.preventDefault();
        });

        document.addEventListener('mousedown', (event) => {
          if(event.target.closest && event.target.closest('#selToolbar, #blockToolbar, #outputRulePopover')) return;
          this.hideSelToolbar();
          this.hideBlockToolbar();
        });

        this.bindSelectionFormatButtons();
      });
    }

    // 한 번 클릭하면 편집 메뉴를 열고, 일정 거리 이상 움직이면 기존 드래그 이동을 시작한다.
    trackSeparatorDrag(readDragContext, MOVE_PX, suppressClick, e){
      const sx = e.clientX, sy = e.clientY;
      const cleanup = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
      };
      const onMove = ev => {
        if(Math.hypot(ev.clientX - sx, ev.clientY - sy) < MOVE_PX) return;
        cleanup();
        const dragCtx = readDragContext();
        if(dragCtx){
          if(this.startBlockDrag(dragCtx) === false) return;
          suppressClick();
          // 드래그를 시작시킨 첫 이동도 목적지 계산에 포함한다. 다음 mousemove 없이
          // 바로 놓는 빠른 조작에서는 이 좌표를 버리면 moved가 끝내 false로 남는다.
          this.onBlockDragMove(ev);
        }
      };
      const onUp = () => cleanup();
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    }

    bindSeparatorInteraction(target, dragCtx, menuCtx, refreshContext = null){
      const MOVE_PX = 7;
      let suppressClick = false;
      const refresh = () => {
        if(!refreshContext) return true;
        const contexts = refreshContext();
        if(!contexts) return false;
        ({dragCtx, menuCtx} = contexts);
        return true;
      };

      target.addEventListener('mousedown', event => {
        if(event.button !== 0) return;
        event.preventDefault();
        if(refreshContext){
          // 코멘트 글을 쓰다 사진을 조작해도 blur 저장을 먼저 마친 뒤 최신 줄에 연결한다.
          const active = document.activeElement;
          if(active && active.matches('[data-preview-direct-edit="true"]')) active.blur();
          if(this.host.previewRenderPending()) this.host.uiUpdateEffects.renderNow();
          if(!refresh()) return;
        }
        this.trackSeparatorDrag(() => dragCtx, MOVE_PX, () => { suppressClick = true; }, event);
      });
      target.addEventListener('click', event => {
        event.preventDefault();
        if(suppressClick){ suppressClick = false; return; }
        if(!refresh()) return;
        this.showBlockToolbar(menuCtx);
      });
      target.addEventListener('contextmenu', event => event.preventDefault());
    }

    bindSeparatorBlockInteraction(block, type, dragCtx, menuCtx){
      if(!block || block.dataset.mosaicSeparatorEditBound === 'true') return;
      block.dataset.mosaicSeparatorEditBound = 'true';
      if(type === 'hr'){
        // 1px 선 자체 대신 충분히 넓은 투명 클릭 영역을 사용한다.
        block.style.position = 'relative';
        const hit = document.createElement('div');
        hit.dataset.mosaicSeparatorHit = 'true';
        hit.style.cssText = `position:absolute; z-index:2; left:0; right:0; top:-15px; height:32px; cursor:${dragCtx ? 'grab' : 'pointer'}; user-select:none;`;
        hit.title = dragCtx ? '클릭해서 변경/삭제 · 드래그로 이동' : '클릭해서 변경/삭제';
        this.bindSeparatorInteraction(hit, dragCtx, menuCtx);
        block.appendChild(hit);
        return;
      }
      block.style.cursor = dragCtx ? 'grab' : 'pointer';
      block.style.userSelect = 'none';
      block.title = dragCtx ? '클릭해서 변경/삭제 · 드래그로 이동' : '클릭해서 변경/삭제';
      this.bindSeparatorInteraction(block, dragCtx, menuCtx);
    }

    bindImageBlockInteraction(block, dragCtx, menuCtx, refreshContext = null){
      if(!block || block.dataset.mosaicImageEditBound === 'true') return;
      block.dataset.mosaicImageEditBound = 'true';
      block.style.cursor = dragCtx ? 'grab' : 'pointer';
      block.title = dragCtx ? '클릭해서 삭제/비율/캡션 · 드래그로 이미지 이동' : '클릭해서 이미지 삭제/비율/캡션 편집';
      this.bindSeparatorInteraction(block, dragCtx, menuCtx, refreshContext);
    }

    // 이미지의 전체 순서·원문이 그대로일 때만 최신 코멘트의 줄 번호와 문단 경계를 갱신한다.
    // 글을 직접 수정해 줄 수가 바뀌어도 이미지 주소가 같은 다른 코멘트로 연결하지 않는다.
    commentImageInteractionContexts(seed){
      const ctx = this.previewCommentContexts().find(context => context.ta === seed.ta);
      if(!ctx) return null;
      const rendered = commentRenderedEntries(ctx);
      if(!rendered) return null;
      const lines = ctx.ta.value.split('\n');
      const images = rendered.filter(item => item.entry.image);
      if(JSON.stringify(images.map(item => lines[item.entry.raw])) !== seed.imageSequence) return null;
      const image = images[seed.imageIndex];
      if(!image) return null;
      const {entry, block, nested} = image;
      if(!block.matches('[data-mosaic-comment-image]') || !block.querySelector('img')) return null;
      const entries = commentDisplayEntries(ctx.ta), blocks = Array.from(ctx.commentEl.children);
      const index = blocks.indexOf(block);
      const sourceValue = ctx.ta.value;
      return {
        menuCtx:{block,ta:ctx.ta,raw:entry.raw,type:'img',comment:true,sourceValue},
        dragCtx:nested ? null : {block,blocks,map:entries.map(item => ({startRaw:item.raw})),ta:ctx.ta,
        srcIndex:index,label:'코멘트 이미지',type:'img',comment:true,sourceValue}
      };
    }

    enableCommentImageInteractions(){
      this.previewCommentContexts().forEach(ctx => {
        const images = (commentRenderedEntries(ctx) || []).filter(item => item.entry.image);
        const lines = ctx.ta.value.split('\n');
        const imageSequence = JSON.stringify(images.map(item => lines[item.entry.raw]));
        images.forEach((item, imageIndex) => {
          const refresh = () => this.commentImageInteractionContexts({ta:ctx.ta,imageIndex,imageSequence});
          const contexts = refresh();
          if(contexts) this.bindImageBlockInteraction(contexts.menuCtx.block, contexts.dragCtx, contexts.menuCtx, refresh);
        });
      });
    }

    // 최상위 이미지·문단 구분 요소는 드래그 이동도 지원한다.
    // 접기 안쪽 이미지는 구조를 깨지 않도록 이동은 막고 클릭 편집만 연결한다.
    bodyImageBinder(ta, bodyDiv){
      const bindRemainingBodyImages = () => {
        const sourceImages = [];
        ta.value.split('\n').forEach((line, raw) => {
          if(MosaicRenderer.parseBodyImageLine(line)) sourceImages.push({ raw });
        });
        const previewImages = Array.from(bodyDiv.querySelectorAll('img'));
        if(sourceImages.length !== previewImages.length) return;
        previewImages.forEach((img, index) => {
          const block = img.parentElement;
          this.bindImageBlockInteraction(block, null, {
            block,
            ta,
            raw: sourceImages[index].raw,
            type: 'img'
          });
        });
      };
      return bindRemainingBodyImages;
    }

    bodySeparatorBinder(ta, bodyDiv){
      const bindRemainingBodySeparators = () => {
        const sourceSeparators = [];
        ta.value.split('\n').forEach((line, raw) => {
          const token = line.trim().toUpperCase();
          if(token === '[HR]') sourceSeparators.push({ raw, type:'hr' });
          else if(token === '[HR2]') sourceSeparators.push({ raw, type:'hr2' });
          else if(token === '[HR3]') sourceSeparators.push({ raw, type:'hr3' });
          else if(token === '[HR4]' || token === '[GAP]') sourceSeparators.push({ raw, type:'hr4' });
        });
        const previewSeparators = Array.from(bodyDiv.querySelectorAll('[data-mosaic-generated="true"]'))
          .map(block => ({ block, type:previewSeparatorType(block) }))
          .filter(item => item.type);
        if(sourceSeparators.length !== previewSeparators.length) return;
        previewSeparators.forEach((item, index) => {
          const source = sourceSeparators[index];
          if(source.type !== item.type || item.block.dataset.mosaicSeparatorEditBound === 'true') return;
          this.bindSeparatorBlockInteraction(item.block, item.type, null, {
            block:item.block,
            ta,
            raw:source.raw,
            type:item.type
          });
        });
      };
      return bindRemainingBodySeparators;
    }

    bindDraggableBlocks(ta, map, blocks){
      blocks.forEach((block, i) => {
        const info = map[i];
        if(info.kind !== 'line') return;
        const text = info.text;
        const isImg = !!MosaicRenderer.parseBodyImageLine(text);
        const isHr = /^\[HR\]$/i.test(text);
        const isHr2 = /^\[HR2\]$/i.test(text);
        const isHr3 = /^\[HR3\]$/i.test(text);
        const isHr4 = /^\[(?:HR4|GAP)\]$/i.test(text);
        if(!isImg && !isHr && !isHr2 && !isHr3 && !isHr4) return;
        if(isImg && !block.querySelector('img')) return;

        const label = isImg ? '이미지'
          : (isHr ? '구분선' : (isHr2 ? '장면 전환' : (isHr3 ? '호흡 구분' : '여백')));
        const type = isImg ? 'img' : (isHr ? 'hr' : (isHr2 ? 'hr2' : (isHr3 ? 'hr3' : 'hr4')));
        const dragCtx = { block, blocks, map, ta, srcIndex:i, label, type };
        const menuCtx = { block, ta, raw:info.startRaw, type };

        if(isHr || isHr2 || isHr3 || isHr4){
          this.bindSeparatorBlockInteraction(block, type, dragCtx, menuCtx);
        } else {
          this.bindImageBlockInteraction(block, dragCtx, menuCtx);
        }
      });
    }

    bindCardBlockDrag(editors, nonEmpty, cardEl, cardIdx){
      const sourceIndex = Number(cardEl.dataset.mosaicCardIndex);
      const editor = Number.isInteger(sourceIndex) ? editors[sourceIndex] : nonEmpty[cardIdx];
      if(!editor) return;
      const textarea = editor.querySelector('textarea');
      const settings = this.host.getSettings();
      // MosaicRenderer.assembleBody의 [BR] 결합과 대사 분할을 모두 반영해 이미지·구분선의
      // 드래그 대상 수가 실제 미리보기 최상위 블록 수와 항상 같게 한다.
      const entries = this.host.sourceMap.topLevelSourceEntries(textarea.value, {...settings,outputRuleExclusions:this.host.sourceMap.editorOutputRuleExclusions(textarea)});
      const map = this.host.sourceMap.topLevelMap(entries);

      // 카드 본문 컨테이너: details면 summary 다음, div면 첫 자식
      const bodyDiv = previewCardBody(cardEl);
      if(!bodyDiv) return;

      // 원문과 출력의 이미지 순서는 같으므로, 접기 안쪽 이미지도 원문 줄과 안전하게 연결할 수 있다.
      const bindRemainingBodyImages = this.bodyImageBinder(textarea, bodyDiv);

      // 접기 내부의 문단 구분 요소도 출력 순서와 원문 순서로 연결한다.
      // 최상위 요소만 대상으로 삼던 기존 매핑에서 빠진 항목은 클릭 편집만 허용하고,
      // 접기 구조를 깨뜨릴 수 있는 드래그 이동은 막는다.
      const bindRemainingBodySeparators = this.bodySeparatorBinder(textarea, bodyDiv);

      // 꼬리말은 전용 표식으로 제외한다. 문단 수 차이를 꼬리말로 추정하면
      // 출력 전용 삭제가 적용된 카드에서 실제 문단이나 꼬리말을 이동 대상으로 오인한다.
      const blocks = Array.from(bodyDiv.children).filter(block => !block.hasAttribute('data-mosaic-footer'));
      if(blocks.length !== map.length){
        bindRemainingBodyImages();
        bindRemainingBodySeparators();
        return;
      }

      this.bindDraggableBlocks(textarea, map, blocks);
      bindRemainingBodyImages();
      bindRemainingBodySeparators();
    }

    enableBlockDrag(preview){
      const editors = Array.from(document.querySelectorAll('#cardEditors .cardEditor'));
      // 출력에서 빈 카드는 제외되므로, 내용 있는 본문 카드만 순서대로 대응시킨다.
      // 코멘트는 별도 최상위 블록이라 이전 순번 폴백에 섞이면 카드 드래그 대상이 밀릴 수 있다.
      const nonEmpty = editors.filter(ed => ed.dataset.blockType !== 'comment'
        && ed.querySelector('textarea').value.split('\n').some(line => line.trim() !== ''));

      // 미리보기 최상위 자식 중 '카드'만 골라냄 (썸네일 p, 이미지 밴드, 표제 밴드 제외)
      const indexedCardEls = Array.from(preview.querySelectorAll(':scope > [data-mosaic-card-index]'));
      const cardEls = indexedCardEls.length ? indexedCardEls : Array.from(preview.children).filter(element => {
        if(element.hasAttribute('data-mosaic-comment-index')) return false;
        if(element.tagName === 'DETAILS') return true;
        if(element.tagName !== 'DIV') return false;
        if(element.style.backgroundImage) return false;
        const inner = element.firstElementChild;
        return !!(inner && inner.tagName === 'DIV');
      });

      cardEls.forEach((cardEl, cardIdx) => {
        this.bindCardBlockDrag(editors, nonEmpty, cardEl, cardIdx);
      });
      this.enableCommentImageInteractions();
    }

    startBlockDrag(ctx){
      if(!previewBlockContextCurrent(ctx)) return false;
      const { block } = ctx;
      block.style.opacity = '0.45';
      block.style.cursor = 'grabbing';

      const marker = document.createElement('div');
      marker.style.cssText = 'height:3px; background:#111; border-radius:2px; margin:4px 0; pointer-events:none;';
      this.previewEditState.drag = Object.assign({}, ctx, { marker, destIndex:null, moved:false });

      document.addEventListener('mousemove', this.onBlockDragMove);
      document.addEventListener('mouseup', this.onBlockDragEnd);
    }

    onBlockDragMove = (e) => {
      if(!this.previewEditState.drag) return;
      this.previewEditState.drag.moved = true;
      const { blocks, marker, srcIndex } = this.previewEditState.drag;
      // 커서와 가장 가까운 삽입 지점(문단 경계)을 찾음
      let dest = blocks.length;
      for(let i = 0; i < blocks.length; i++){
        const bounds = blocks[i].getBoundingClientRect();
        if(e.clientY < bounds.top + bounds.height / 2){ dest = i; break; }
      }
      this.previewEditState.drag.destIndex = dest;
      // 제자리면 표시 안 함
      if(dest === srcIndex || dest === srcIndex + 1){
        if(marker.parentNode) marker.remove();
        return;
      }
      const ref = blocks[dest];
      if(ref) ref.parentNode.insertBefore(marker, ref);
        else blocks[blocks.length - 1].parentNode.appendChild(marker);
    };

    onBlockDragEnd = () => {
      document.removeEventListener('mousemove', this.onBlockDragMove);
      document.removeEventListener('mouseup', this.onBlockDragEnd);
      if(!this.previewEditState.drag) return;
      const context = this.previewEditState.drag;
      const { block, marker, map, ta:textarea, srcIndex, destIndex, moved, label, type, comment } = context;
      block.style.opacity = '';
      block.style.cursor = 'grab';
      if(marker.parentNode) marker.remove();
      this.previewEditState.drag = null;

      if(!previewBlockContextCurrent(context)) return;
      if(!moved || destIndex === null) return;
      if(destIndex === srcIndex || destIndex === srcIndex + 1) return; // 제자리

      const srcRaw = map[srcIndex].startRaw;
      const destInfo = destIndex < map.length ? map[destIndex] : null;
      const destRaw = destInfo ? destInfo.startRaw : null;
      const splitMove = (type === 'hr' || type === 'hr2')
        ? moveSeparatorIntoSplitLine(textarea.value, srcRaw, destInfo, this.host.getSettings())
        : null;
      const nextText = splitMove === null
        ? moveLineInText(textarea.value, srcRaw, destRaw, comment)
        : splitMove;
      if(nextText === textarea.value) return;
      this.host.snapshotCards();
      textarea.value = nextText;
      this.host.uiUpdateEffects.committedChange();
      this.host.showUndoToast(splitMove === null ? `${label} 위치 변경.` : `${label} 위치 변경 · 원문 자동 분리.`);
    };

    isCommitting(){ return this.previewEditState.committing; }

    setReady(ready){ this.previewEditState.ready = !!ready; }
  }

  function createPreviewInteractions(host){
    const instance = new PreviewInteractions(host);
    return Object.freeze({
      CENTER_RE: instance.CENTER_RE,
      FMT_RE: instance.FMT_RE,
      FMT_WRAP: instance.FMT_WRAP,
      bindBlockToolbarEvents: function bindBlockToolbarEvents(){ return instance.bindBlockToolbarEvents(); },
      bindOutputRuleInteractions: function bindOutputRuleInteractions(){ return instance.bindOutputRuleInteractions(); },
      bindPreviewSelectionEvents: function bindPreviewSelectionEvents(){ return instance.bindPreviewSelectionEvents(); },
      commentDisplayEntries,
      commentRenderedEntries,
      commitActiveDirectEdit: function commitActiveDirectEdit({forceComposition = false} = {}){ return instance.commitActiveDirectEdit({forceComposition}); },
      hasUncommittedDirectEdit: function hasUncommittedDirectEdit(){ return instance.hasUncommittedDirectEdit(); },
      decorateOutputRuleOccurrences: function decorateOutputRuleOccurrences(){ return instance.decorateOutputRuleOccurrences(); },
      decorateParallelOccurrences: function decorateParallelOccurrences(){ return instance.decorateParallelOccurrences(); },
      decoratePreviewCardTitlePositionLinks: function decoratePreviewCardTitlePositionLinks(){ return instance.decoratePreviewCardTitlePositionLinks(); },
      decoratePreviewCoverImageNavigation: function decoratePreviewCoverImageNavigation(){ return instance.decoratePreviewCoverImageNavigation(); },
      decoratePreviewCreditEditors: function decoratePreviewCreditEditors(){ return instance.decoratePreviewCreditEditors(); },
      decoratePreviewFooterEditor: function decoratePreviewFooterEditor(){ return instance.decoratePreviewFooterEditor(); },
      decoratePreviewDirectEditors: function decoratePreviewDirectEditors(){ return instance.decoratePreviewDirectEditors(); },
      decoratePreviewProfileEditors: function decoratePreviewProfileEditors(){ return instance.decoratePreviewProfileEditors(); },
      discardActiveDirectEdit: function discardActiveDirectEdit(){ return instance.discardActiveDirectEdit(); },
      enableBlockDrag: function enableBlockDrag(preview){ return instance.enableBlockDrag(preview); },
      enablePreviewDirectEditor: function enablePreviewDirectEditor(el, descriptor, label){ return instance.enablePreviewDirectEditor(el, descriptor, label); },
      findBlockSource: function findBlockSource(node){ return instance.findBlockSource(node); },
      hideBlockToolbar: function hideBlockToolbar(){ return instance.hideBlockToolbar(); },
      hideOutputRulePopover: function hideOutputRulePopover(){ return instance.hideOutputRulePopover(); },
      hideSelToolbar: function hideSelToolbar(){ return instance.hideSelToolbar(); },
      isCommitting: function isCommitting(){ return instance.isCommitting(); },
      layoutOutputRuleMarkers: function layoutOutputRuleMarkers(){ return instance.layoutOutputRuleMarkers(); },
      previewCardBody,
      previewCardContexts: function previewCardContexts(){ return instance.previewCardContexts(); },
      previewCommentContexts: function previewCommentContexts(){ return instance.previewCommentContexts(); },
      previewEditableText,
      previewSourceBlocks,
      previewSourceMatches,
      setReady: function setReady(ready){ return instance.setReady(ready); }
    });
  }

  globalThis.MosaicUIParts.previewEdit = Object.freeze({createPreviewInteractions});
}
