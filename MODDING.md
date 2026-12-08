# 직접 개조 안내

HTML·CSS·JS를 수정하고 `index.html`을 다시 열면 됩니다. 설치·빌드·번들 생성은 없으며, 저장소의 코드와 실행하는 코드가 같습니다. 구조를 바꿀 때의 유지보수 원칙은 [AGENTS.md](AGENTS.md)를 참고합니다.

## 수정할 파일 찾기

| 바꾸려는 부분 | 파일과 검색할 이름 |
|---|---|
| 디자인 기본값·허용 타입·범위 | `state.js` → `DEFAULT_STYLE`, `STYLE_SCHEMA` |
| 본문 문법 해석 | `parser.js` |
| 검색·대치의 문구 매칭 | `parser.js` → `literalMatchRanges` |
| 표시 글자와 원문 위치의 대응·제외 범위 | `ui-source.js` → `createSourceMapping` |
| 출력 HTML·인용선 등 출력 간격 | `renderer.js` → `buildParagraph`, `buildProfileBlock`, `buildCard` |
| 작업 화면의 모양 | `styles.css`, `index.html` |
| 카드 입력·추가·삭제·이동·커서 분할 | `ui-editor.js` → `createCardEditors`, `splitCardAtCursor` |
| 카드 분할의 원문·제외 범위 계산 | `ui-source.js` → `planCardSplit` |
| 접힌 본문 입력의 카드·코멘트 개수 | `ui-editor.js` → `syncBodyInputCount`, `renumberCards` |
| 이름·키워드 규칙의 직접 수정 | `ui.js` → `createOutputRuleEditing`, `renderReplacementRuleItems` |
| 접힌 카드 구성의 요약 | `ui.js` → `syncDesignSummaryText` |
| 전체 화면 입력·찾기 | `ui-editor.js` → `createFullscreenEditor` |
| 미리보기 찾기·바꾸기 | `ui-preview-view.js` → `createPreviewSearch` |
| 미리보기 클릭·직접 편집·선택 서식 | `ui-preview-edit.js` → `createPreviewInteractions` |
| 본문·메모·코멘트 편집의 원문 변경안 계산 | `ui-source.js` → `createPreviewSourceEdits` |
| 출력·저장 설정 읽기 | `ui.js` → `createSettingsReader` |
| 컨트롤 표시·활성화·동기화 캐시 | `ui.js` → `createControlSync` |
| 미리보기 도구모음·접기·전체 화면 배치 | `ui-preview-view.js` → `createPreviewLayout` |
| 모바일 본문·미리보기 이동 | `ui-preview-view.js` → `createMobilePanelNavigation` |
| 보관함·테마·프리셋·크레딧 | `ui-library.js` → `createLibrary`, `createCredit` |
| 변경 후 렌더·저장·히스토리 순서 | `app.js` → `changes`, `replaceWork` |
| 저장 키·직렬화·복원 | `storage.js`, `state.js` |

담당 파일의 `create...` 함수가 구현이고, `ui.js`의 같은 이름 호출이 기능 사이의 연결 목록입니다. 예를 들어 카드 입력은 `ui-editor.js`의 `createCardEditors(host)`에서 수정하고, 다른 기능과의 연결은 `ui.js`의 `createCardEditors({...})`에서 수정합니다.

좁은 헤더에서 아래줄로 내려가는 `Mosaic Log`는 `styles.css`의 `@container sidebar (max-width: 410px)` 안에서 오른쪽으로 1.5px 옮겨 광학 정렬합니다. 영문 이름만 시각적으로 이동하며 한글 제목·버전·줄 높이는 유지합니다.

한글 제목의 `조`는 `index.html`에서 `.brandInitial`로 감싸고 오른쪽에 0.5px 여백을 둡니다. `로`는 `.brandLogInitial`로 감싸고 오른쪽에 0.25px 여백을 둡니다. `조·각`, `로·그` 사이만 조정하며 실제 공백 문자는 추가하지 않습니다.

영문 이름의 `os`, `Lo` 묶음에는 `.enTighterSpacing`으로 자간 0.3px를 적용하고 오른쪽에 0.15px 여백을 둡니다. `o–s`, `L–o` 사이는 기본값보다 각각 약 0.3px 좁히되, 묶음 뒤의 `s–a`, `o–g` 사이는 기존 자간 0.45px에 맞춥니다. `i`에는 `.enTightSpacing`으로 자간 0.45px를 적용해 `i–c` 사이를 약 0.15px 좁힙니다. 나머지 기본 자간 0.6px와 첫 글자의 광학 정렬은 유지합니다. `os`와 `Lo`는 각각 하나의 묶음으로 두어 원래 커닝을 보존합니다.

버전 표시의 `v`는 `.versionPrefix`로 감싸고 오른쪽에 0.5px 여백을 추가합니다. 숫자 사이의 기본 자간 0.25px와 버전 문자열은 유지하며 실제 공백 문자는 넣지 않습니다.

## 파일 로드와 기능 조립

UI 파일 6개와 공통 파일 5개로 구성됩니다. `index.html`의 `defer` 로드 순서는 다음과 같습니다.

```text
state.js → parser.js → renderer.js
→ ui-source.js → ui-editor.js → ui-preview-edit.js → ui-preview-view.js → ui-library.js
→ ui.js → storage.js → app.js
```

UI 부품 5개는 생성 함수 묶음만 `MosaicUIParts`에 등록합니다. `ui-source.js`가 등록 공간을 만들고, `ui.js`가 목록을 고정한 뒤 기능을 조립합니다. `app.js`는 명령 주입과 초기화를 이어갑니다. 등록 시점에는 이벤트를 연결하거나 입력창을 만들지 않습니다.

일반 개조 코드는 `MosaicUI`·`MosaicApp` API를 사용합니다. `MosaicUIParts`에는 편집 데이터·캐시·검색 상태를 넣지 않습니다. 기능 사이의 새 연결은 필요한 동작을 `host` 인자로 전달합니다. 부품 파일에서 `ui.js`의 비공개 변수를 직접 참조하지 않습니다.

기존 기능은 담당 함수에서 수정합니다. 같은 부품 파일에 생성 함수를 추가한다면 파일 끝의 반환 목록과 `ui.js`의 묶음 읽기·생성 호출도 연결합니다.

## 시작 화면과 기본 표지

첫 화면은 `index.html`의 본문 탭 활성 표시로 정합니다. `app.js`는 활성 탭을 읽어 탭별 스크롤을 관리합니다. 본문 입력은 펼치되 자동 포커스는 주지 않습니다. 기본 표지 URL과 표시 체크값은 비어 있는 상태로 시작합니다.

본문 입력 제목의 강조 배경은 `styles.css`의 `#tabBody .bodyEditorFold > summary.foldHead`에서 정합니다. 접힘·펼침 모두 UI 강조색 14%, 호버 18%를 사용합니다. color-mix 미지원 환경의 `::before` 불투명도도 같은 값으로 맞춥니다. 다른 그룹의 배경과 글자·테두리·여백은 유지합니다.

예전 기본 표지 URL의 복원 처리는 `state.js`의 `normalizeRetiredCoverImageFields()`에서 정합니다. 초안과 작업 복원에서 함께 사용하며, 작성 내용·다른 이미지·보관함 원본을 지우지 않습니다.

## 접힌 그룹의 요약

본문 입력의 `bodyInputSummary`는 `ui-editor.js`의 `renumberCards()`에서 카드·코멘트를 따로 셉니다. 빈 카드와 출력에서 숨긴 카드도 포함하고, 코멘트가 없으면 코멘트 개수는 생략합니다. `clearCardEditors()`에서도 개수를 비웁니다. 저장 필드를 추가하거나 출력용 글자 수 카운터와 섞지 않습니다.

카드 구성의 `layoutDesignSummary`는 `syncDesignSummaryText()`에서 폭·외곽선·이어보기 순서로 표시합니다. 폭은 `680px`처럼 쓰고, 나머지는 켜진 항목만 표시합니다. 펼친 상태의 본문 폭 선택지 이름은 유지합니다. 두 요약은 그룹이 접혔을 때만 표시하고, 좁은 화면에서는 끝을 생략해 제목과 접기 버튼을 남깁니다.

이름 바꾸기·키워드 치환의 `nameRuleSummary`·`keywordRuleSummary`도 같은 `bodyFoldMeta` 표시를 사용합니다. `renderReplacementRuleItems()`에서 `syncOutputRuleSummary()`로 정규화된 규칙 중 켜진 수를 셉니다. 규칙이 없으면 숨기고, 모두 OFF면 `활성 규칙 0개`로 표시합니다. 실제 본문에 일치하는 문구가 있는지와 관계없이 스위치 상태를 기준으로 하며, 켜진 삭제·공백 규칙도 포함합니다. 추가·삭제·스위치 전환·실행 취소·복원은 기존 목록 갱신 경로를 사용하고 개수를 별도 저장하지 않습니다.

문단 설정의 `paragraphSettingsSummary`는 `syncParagraphSettingsUI()`에서 선택값을 읽어 `들여쓰기 · 가운데 · 코멘트` 순서로 표시합니다. 들여쓰기 ON, `PARAGRAPH_CENTER_IDS` 중 하나 이상 ON, 코멘트 폭 또는 정렬이 기본값과 다른 경우에 각각 해당 단어를 넣습니다. 종류별로 한 번만 표시하고 모두 기본이면 숨깁니다. 관련 본문이 없어 일시적으로 비활성화된 항목도 저장된 선택값을 기준으로 합니다. 가운데 정렬의 여섯 필드는 컨트롤 동기화 캐시에도 포함해 변경·복원 직후 요약을 갱신합니다. 기존 `bodyFoldMeta` 스타일을 사용해 펼쳤을 때는 숨기고 별도 저장 필드는 추가하지 않습니다.

## 이름·키워드 규칙 수정

`ui.js`의 `createOutputRuleEditing(host)`가 임시 입력·검증·확정·취소를 관리합니다. `renderReplacementRuleItems()`는 두 종류의 규칙에 같은 편집 동작을 연결합니다. 문구를 누르거나 키보드로 선택해 Enter를 누르면 편집하고, Enter·다른 곳 클릭으로 적용하며 Esc로 취소합니다. 한글 조합 중 Enter는 확정하지 않습니다.

이름은 앞뒤 공백을 정리하고 두 문구를 모두 요구합니다. 키워드는 공백을 보존하고 바꿀 문구가 비어 있으면 삭제 규칙으로 처리합니다. 각 문구는 80자까지이며 중복 찾을 문구와 같은 문구로의 치환은 거절합니다. 잘못된 값을 Enter로 확정하면 안내하고 계속 편집하며, 다른 곳을 누르면 이전 값으로 복구합니다.

이름 규칙의 조사 판정은 `parser.js`의 `hasBatchim()`·`nameRuleReplacement()`가 담당합니다. `char`·`user`와 `{{char}}`·`{{user}}`는 대소문자와 관계없이 받침 없는 발음으로 처리해 ‘는·가·를·와’를 붙입니다. 중괄호를 포함한 문구 자체는 바꾸지 않습니다. 빠른 출력 치환과 원문 범위 추적은 같은 판정을 사용하며, 키워드 규칙에는 조사 변환을 적용하지 않습니다.

규칙 목록에서 빈 결과는 `삭제 처리`, 공백만 있는 결과는 `공백 N칸`으로 표시합니다. 두 안내는 `.replacementRuleTo.isEmptyResult`의 10.5px·`--help-ink` 색으로 통일합니다. 실제 글자 `삭제`로 치환하는 규칙은 일반 문구의 크기·색을 유지합니다. 안내 문구는 화면 표시만 담당하며, 편집·저장·출력에는 원래의 빈 문자열이나 공백을 사용합니다.

확정은 기존 스냅샷·`uiUpdateEffects.committedChange()` 경로를 사용합니다. 규칙 ID·순서·적용 상태와 본문 원문은 유지합니다. 부분 제외 내역도 삭제하지 않으며 기존처럼 ID·원래 문구·바꿀 문구가 일치할 때 적용합니다. 문구가 달라진 규칙으로 제외 범위를 자동 이전하지 않습니다.

확정할 때는 `saveNameRules(rules, false)`·`saveKeywordRules(rules, false)`로 값을 쓰고 해당 행만 갱신합니다. 목록 전체를 다시 만들면 다음 문구·스위치·제거 버튼을 누르는 클릭을 잃을 수 있습니다. 검증 안내는 새 입력을 시작하면 지워 같은 문제를 막습니다. 전체 작업 복원과 목록 재생성 전에는 `discard()`로 미확정 입력을 버립니다. 모바일 이탈 시에는 확정 후 기존 초안 저장 경로를 사용합니다. 임시 편집 상태와 요약 개수는 저장하지 않습니다.

## 디자인 기본값 바꾸기

`state.js`의 `DEFAULT_STYLE`을 수정합니다. 대사·나레이션 기본 크기는 14px, 줄간격은 1.6배입니다. 예를 들어 `narrSize: '14'`를 `'16'`으로 바꾸면 새 시작과 디자인 초기화에서 16px를 사용합니다.

`initializeStyleDefaults`가 초기화 시 HTML 컨트롤과 숫자·색상 입력 미러를 채우므로, HTML에 같은 디자인 기본값을 중복 작성하지 않습니다. 기존 초안이 있으면 저장된 값이 우선합니다. 새 기본값은 별도 브라우저 저장 공간에서 확인하거나, 작업을 백업한 뒤 디자인 초기화로 확인합니다.

허용 범위나 선택지를 바꿀 때는 `STYLE_SCHEMA`와 `index.html`의 컨트롤도 확인합니다. 작업 초기값은 `WORK_FIELD_DEFAULTS`·`WORK_BOOLEAN_DEFAULTS`, 처음 보이는 예제 내용은 별도로 관리합니다.

## 데이터 흐름

```text
카드·설정 입력 → UI 원본 변경 → app.js의 changes
                                ├─ 렌더·카운터 갱신
                                │   └─ settings + cards → renderer → 미리보기·HTML
                                └─ 원본 수집 → storage → 초안 저장

HTML·보관함·작업 히스토리 → replaceWork
                          └─ applyState → 필요한 상태 정리 → 렌더·저장

미리보기 편집 → 연결 확인 → 원문 변경안 계산 → 공통 적용 → input → 작업 기록
```

현재 카드 원문은 카드 입력창이 관리하고, 전체 화면 입력창은 그 원문과 연결된 미러입니다. 별도의 장기 본문 복사본을 만들지 않습니다.

`createCardEditor()`는 기존 `fsBtn`을 보조 메뉴 대신 `.cardEditorHead .headRight`의 더보기 앞에 둡니다. `data-card-action="fullscreen"`과 카드 루트의 기존 위임 이벤트를 유지하며, 전체 화면을 열기 전에 열려 있는 카드 보조 메뉴를 닫습니다. 입력 미러·선택 위치·닫기·저장 동작과 코멘트 헤더는 바꾸지 않습니다.

직접 편집의 원문 교체는 `ui-source.js`의 `replaceInlineSourceRange()`에서 기존 서식 마커의 짝을 맞춥니다. 교체 범위가 `**`·`__`·`*`·`***`의 한쪽 마커만 포함하면, 해당 서식의 내용이 모두 사라지는 경우 반대 마커도 제거합니다. 서식이 있는 내용이 일부 남으면 수정 경계에서 마커를 닫거나 열어 그 내용의 서식을 보존합니다. 마커 쌍은 `parser.js`의 `inlineFormatRanges()`를 출력 분리와 편집 투영이 공유합니다. `sliceInlineSource()`는 출력 조각의 서식을 닫고 다시 열며 입력 원문을 바꾸지 않습니다. 서식이 조각 경계에 걸친 직접 편집은 원문 줄 전체의 좌표로 적용하고, 닫는 마커 직전의 글자 추가는 같은 서식 안에 남깁니다. 일반 교체와 병행 원문 교체가 같은 처리를 사용합니다. 문단 전체 교체·부분 교체·중첩 서식·실행 취소·새로고침을 함께 확인합니다.

| 읽기 API | 반환값·용도 |
|---|---|
| `MosaicUI.cards.all()` | 카드·코멘트 원본 배열 |
| `MosaicUI.work.collect()` | `{cards, fields}` — 작업 원본 |
| `MosaicUI.work.collectSlot()` | `{cards, fields, style}` — 보관함·HTML 복원·히스토리 |
| `MosaicUI.captureDraftUiState()` | `{fields, booleans, style, cards}` — 초안·복원 실패 시 되돌림 |
| `MosaicUI.currentStyleValues()` | 저장용 디자인 원본 |
| `MosaicUI.getSettings()` | 기본값·정규화·고급 옵션을 적용한 출력용 설정 |

수집 결과는 호출 시점의 새 데이터이며, 객체를 바꿔도 화면에 자동 적용되지 않습니다. 저장에는 원본 값을, 출력에는 `getSettings()`를 사용합니다. 출력용 설정으로 저장 데이터를 대체하면 공백이나 꺼진 고급 설정 등의 값이 달라질 수 있습니다. DOM·검색 포커스·런타임 카드 식별자는 저장 형식에 넣지 않습니다.

## 변경 후 처리 연결하기

값을 바꾼 뒤 아래 공통 경로를 사용합니다. UI 내부는 주입된 `appCommands.changes`, 외부 개조 코드는 `MosaicApp.changes`로 호출합니다.

| 경로 | 처리 |
|---|---|
| `settingsInput(id)` | 렌더·초안 저장 예약, 디자인 필드이면 디자인 히스토리 묶음 예약 |
| `liveInput()` | 렌더·카운터·초안 저장 예약 |
| `controlChange()` | 즉시 렌더·카운터 갱신, 초안 저장 예약 |
| `committedChange()` | 즉시 렌더·카운터 갱신·초안 저장, 저장 성공 여부 반환 |
| `renderedDraftChange()` | 즉시 렌더, 초안 저장 예약 |
| `renderedSavedChange()` | 즉시 렌더·초안 저장, 저장 성공 여부 반환 |
| `styleChange()` | 즉시 렌더·초안 저장·디자인 히스토리 확정, 저장 성공 여부 반환 |

예약된 렌더는 다음 화면 프레임에 실행됩니다. 일반 타이핑의 실행 취소는 브라우저가 관리합니다. 작업 단위 변경은 변경 전 `cards.snapshot()`, 완료 후 `feedback.undo()`로 기록합니다. 기존 `input` 이벤트를 발생시켰다면 이벤트 처리기가 공통 경로를 호출하므로 렌더·저장을 중복 호출하지 않습니다.

디자인 조절은 350ms 동안 묶어 기록합니다. `goActionHistory()`는 대기 중인 디자인 기록을 먼저 확정한 뒤 이동하므로, 조절 직후 실행 취소해도 앞선 카드 작업을 함께 취소하지 않습니다. 대기 기록을 취소할 때는 `cancelStyleHistoryCommit()`으로 타이머와 상태를 함께 정리합니다.

조합 중에는 디자인 기록 타이머의 확정을 미룹니다. 조합 도중 작업 실행 취소·다시 실행을 요청해도 원문과 포커스를 교체하지 않습니다. `MosaicUI.editing.isComposing()`은 UI에서 수집한 조합 상태를 읽으며, `compositionend` 뒤의 최종 `input`이 반영되는 이벤트 순서까지 보호합니다. 이 상태는 저장하지 않습니다.

조합이 끝난 상태의 작업 실행 취소는 대기 중인 디자인 기록을 확정하고 `MosaicUI.editing.commitActive()`로 미리보기·규칙의 미확정 편집을 기존 경로에 기록한 뒤 기록 위치를 이동합니다. 일반 Ctrl/⌘+Z와 브라우저의 `historyUndo`·`historyRedo` 입력은 가로채지 않습니다.

### 본문에 구분선 추가

```js
const textarea = MosaicUI.cards.textareas()[0];
if (textarea) {
  MosaicUI.cards.snapshot();
  textarea.setRangeText('\n\n[HR]\n\n', textarea.selectionStart, textarea.selectionEnd, 'end');
  textarea.dispatchEvent(new Event('input', {bubbles: true}));
  MosaicUI.feedback.undo('구분선 추가.');
}
```

### 디자인 값 변경

```js
const style = MosaicUI.currentStyleValues();
MosaicUI.applyStyleValues({...style, narrSize: '15'});
MosaicApp.changes.styleChange();
```

### 카드 추가 후 작업 전체 적용

```js
const work = MosaicUI.work.collectSlot();
if (work.cards.length < MosaicState.MAX_WORK_BLOCKS) {
  work.cards.push({type: 'card', body: '새 카드', visible: true});
  MosaicUI.cards.snapshot();
  MosaicUI.work.apply(work);
  MosaicUI.feedback.undo('새 카드 추가.');
}
```

`work.apply()`는 `MosaicApp.replaceWork()`를 통해 복원·렌더·저장을 연결합니다. `work.applyState()`는 화면 값만 복원하는 내부용 경로입니다. 시작 시 초안 복원은 검증과 실패 시 되돌림을 포함하는 별도 경로를 유지합니다.

`replaceWork()`는 적용 전 작업 원본·디자인·런타임 카드 식별자와 일시적인 화면 문맥을 보관합니다. 입력 복원·렌더·테마 선택 정리 중 예외가 발생하면 이전 작업을 다시 적용하고 활성 카드·포커스·선택·스크롤·접기·전체 화면·테마 선택을 복구한 뒤 오류를 전달합니다. 실패한 작업은 완료 기록으로 남기지 않습니다. 화면 문맥은 UI의 `work.captureRestoreContext()`·`work.restoreContext()`가 담당하며 저장 자료에는 포함하지 않습니다.

이전 작업의 화면 복구도 실패하면 중간 상태가 초안을 덮어쓰지 않도록 저장을 중지합니다. 이후 정상 작업을 성공적으로 적용하면 저장을 다시 허용합니다. 화면 적용 후 저장만 실패한 경우에는 새 작업을 편집 가능한 상태로 유지하고 기존 저장 실패·충돌 표시를 사용합니다. `work.apply()`와 `replaceWork()`는 저장 성공 여부를 반환하며, 화면 적용·복구 실패는 예외로 구분합니다.

`goActionHistory()`는 화면 적용에 성공한 뒤 기록 위치를 이동합니다. 적용 실패 시 같은 실행 취소·다시 실행을 재시도할 수 있으며, 저장만 실패했을 때는 현재 화면과 일치하는 기록 위치를 유지합니다.

### 카드 분할 수정하기

`ui-editor.js`의 `splitCardAtCursor()`는 해당 입력창의 `selectionStart`를 사용합니다. `⋯` 메뉴를 열 때 `syncCardSplitButton()`이 선택 범위·빈 본문·한글 조합 상태를 확인합니다. 분할 버튼은 `.splitCardBtn`이며 중앙 정렬 버튼 바로 왼쪽에 놓습니다. SVG와 접근성 이름은 `createCardEditor()`에서 정합니다.

보조 도구모음은 같은 카드 안에서 본문·제목을 편집해도 유지합니다. 바깥 클릭·포커스 판정은 열린 카드 전체를 기준으로 하며, 본문 입력·선택·커서 이동·한글 조합 중 분할 버튼 상태를 갱신합니다. `styles.css`의 `.cardActionMenu`가 PC의 일반 도구 폭 24px와 간격 2px를 정합니다. 순서 이동 버튼은 28px 폭·2px 간격·왼쪽 여백 8px로 헤더의 `− ○`와 중심을 맞추며, 구분선도 같은 위치에 놓습니다. 화살표 글자 크기는 바꾸지 않습니다. 삭제 버튼과 화살표 옆 구분선은 같은 의사 요소 스타일을 공유합니다. 최소 사이드바 폭 340px와 모바일 폭 320px에서 실제 버튼 영역이 잘리거나 넘치지 않는지 확인합니다.

620px 이하에서는 `--mobile-card-control-size`로 위·아래 화살표의 크기와 전체 도구 높이를 헤더 버튼에 맞춥니다. 560px 이하에서는 36px, 그보다 넓은 세로 배치에서는 28px입니다. 나머지 도구 너비는 `--mobile-card-tool-width`로 실제 도구모음 안쪽 폭에서 계산하며 26~32px 범위를 사용합니다. 화살표 묶음과 두 구분선 주변의 여백을 먼저 빼고 6개 도구에 나누므로, 화면이 좁아져도 가로 스크롤 없이 들어가야 합니다. 나머지 모바일 도구 아이콘 크기는 14~16px이며 PC 크기와 구분합니다.

카드 순서 이동 화살표는 모바일에서 12px·선 두께 1.2의 SVG(`.cardMoveIcon`)를 사용합니다. 누르는 영역과 정렬은 유지하며, PC에서는 기존 문자 화살표(`.cardMoveGlyph`)를 표시합니다.

다른 카드의 메뉴 버튼으로 전환할 때는 `pointerdown`·`focusin`에서 기존 도구모음을 먼저 접지 않고 `click`에서 교체합니다. 높이가 줄면서 누르려던 버튼이 움직여 클릭이 빗나가는 것을 막기 위한 처리입니다.

`ui-source.js`의 `planCardSplit()`은 원문을 잘라 두 카드와 제외 범위만 계산합니다. 공백을 제거하지 않고, 아래 카드의 제목만 비웁니다. 제외 범위는 절단 위치로 정확히 옮기며, 제외 문구·문자 한가운데나 구분선 정규화로 원문이 바뀌는 위치에서는 나누지 않습니다. 일반 문자열 비교로 반복 문구의 위치를 다시 추정하지 않습니다.

보관함·HTML 불러오기의 카드·코멘트 합계 상한은 기존과 같은 200개입니다. 추가·복제·분할은 `hasEditorCapacity()`에서 `MosaicState.MAX_WORK_BLOCKS`를 확인합니다. 초안 복원에도 쓰는 `addCard()` 자체는 기존 초안의 블록을 자르지 않습니다. 개조 코드로 카드를 추가할 때도 상한을 확인합니다.

적용 시 기존 카드의 원문 매핑을 다시 연결하고 새 카드를 바로 아래에 삽입합니다. `committedChange()`로 렌더·저장을 처리하고 새 입력창 맨 앞에 포커스를 둡니다. 제목·정렬·접기·출력 여부·부분 제외·코멘트 순서와 실행 취소·다시 실행을 함께 확인합니다. 카드가 각각 문법을 해석하므로 대사·강조·접기 구간 안에서 나눌 때의 결과도 구분합니다.

## 미리보기 편집 수정하기

미리보기와 이름·키워드 규칙은 조합 중 포커스를 잃으면 최종 조합 입력까지 받은 뒤 한 번 확정합니다. 전체 작업 복원은 대기 중 확정을 취소하고, 이전 DOM이 분리된 뒤 도착한 이벤트는 새 원문에 반영하지 않습니다. 이탈 저장은 현재 화면에서 읽을 수 있는 편집 내용을 즉시 보존하는 기존 정책을 유지합니다.

예약 렌더는 조합 중이거나 수정 중인 미리보기를 교체하지 않습니다. 확정·취소·포커스 이탈 후 대기 중인 렌더를 다시 예약하며, 원문이 이미 달라진 경우에는 기존 원문 검증으로 오래된 편집의 덮어쓰기를 막습니다. 출력 HTML과 원문 변환 알고리즘은 변경하지 않습니다.

검색과 대치는 `MosaicParser.literalMatchRanges()`의 원문 범위를 공유합니다. 따옴표를 정규화한 뒤 리터럴 정규식으로 검색하며, 문자열 전체를 소문자로 바꾼 위치를 원문에 적용하지 않습니다. `İ`처럼 소문자 변환 시 길이가 달라지는 문자 뒤의 위치를 지키기 위한 규칙입니다. 전체 화면의 현재 대치·전체 대치도 같은 범위를 사용합니다.

- 꼬리말 작성자는 `renderer.js`의 `buildFooter()`에서 표시하고 `ui-preview-edit.js`의 `decoratePreviewFooterEditor()`에서 표시된 이름에만 편집을 연결합니다. 프로필과 같은 `commitPreviewInlineFieldEdit()` 경로로 저장합니다. ©·도구 링크·여백은 편집 영역 밖에 둡니다. 이름이 없으면 편집 영역을 만들지 않으며, 표지 탭의 작성자 입력란에서 추가합니다.
- 꼬리말의 도구 링크 주소는 `buildFooter()`의 `https://mosaic-log.github.io/`입니다. `decoratePreviewFooterEditor()`는 작성자 유무와 관계없이 미리보기 DOM에서만 이 링크의 `href`·`target`을 제거하고 탭 이동에서 제외합니다. 게시용 HTML의 링크는 유지하며, 투명 테마의 기존 링크 없는 표시는 바꾸지 않습니다.
- 본문 위·아래 여백 `cardBodyTopSpace`·`cardBodyBottomSpace`의 범위는 모두 −44~40px, 기본값은 0, 조절 단위는 2px입니다. `index.html`의 입력 범위, `STYLE_SCHEMA`, `cardBodyTopSpacePx()`·`cardBodyBottomSpacePx()`를 함께 맞춥니다. 음수는 해당 기본 패딩에서 빼며 실제 패딩은 0 이상으로 유지합니다. −44px이면 화면 폭과 관계없이 해당 패딩이 0이 됩니다. 이어보기에서 이미 제거한 안쪽 여백은 0으로 유지하고 카드 사이 간격은 바꾸지 않습니다.
- 본문 좌우 기본 여백은 `CARD_INLINE_PADDING`의 `clamp(20px,calc(4.5vw + 2px),26px)`입니다. 기존 저장값 `cardInlinePadding:22`는 반응형 기본값을 뜻하며, 나머지 직접 지정값은 기존 픽셀값을 유지합니다. 위아래 기본값은 `cardBodyVerticalPaddingCss()`의 공통 기준에 `CARD_BODY_PADDING_OFFSET`(−5px)을 더해 37~43px로 맞춥니다. `trimCardBodyEdgeMargins()`는 첫·마지막 요소와 화자 이름의 flow-root 래퍼에서 바깥 margin만 제거합니다. 내부 문단 간격과 부분 접기의 안쪽 여백은 건드리지 않습니다. `cardBodyBottomSpace`는 꼬리말 유무와 관계없이 카드 아래에 적용하고, `footerBodyGap`은 꼬리말 앞 간격만 조절합니다. 꼬리말 앞 기본 간격은 `footerSpacing()`에서 본문 위와 같은 공통 세로 기준에 `CARD_BODY_PADDING_OFFSET`(−5px)과 `FOOTER_BODY_GAP_OFFSET`(+8px)을 적용한 45~51px로 맞춥니다. 문단 간격 모드의 배율은 적용하지 않으며, 본문 위 조절값과 독립적으로 `footerBodyGap`의 사용자 추가값을 더합니다. 꼬리말이 있는 마지막 카드의 아래 기본 안쪽 여백은 `cardBodyBottomPaddingCss(settings, true)`에서 공통 기준과 −5px 보정에 모두 0.5배를 적용해 18.5~21.5px로 줄입니다. 꼬리말이 없는 카드의 37~43px 기본값과 이어보기의 카드 바깥 여백은 유지합니다. 사용자 추가값은 반으로 줄이지 않고 기존 px 값으로 더합니다.

- 연속 인용·메모의 경계 간격은 `quoteMemoSpacing()`에서 함께 계산합니다. `assembleBody()`가 실제 출력 문단의 `prevIsQuoteOrMemo`·`nextIsQuoteOrMemo`를 전달하고, 앞 상자 아래에 기존 기본 아래 여백의 절반(기본 14px)을 두며 다음 상자 위는 0으로 만듭니다. 이 인접 상태는 기존 문단 캐시의 옵션 키에 포함됩니다. `[C]` 정렬과 `[BR]`로 연결한 문단도 같은 판정을 사용하며, 일반 본문·대사·구분선·접기 경계의 간격과 상자 패딩은 바꾸지 않습니다.

- 병행 대사의 표시와 원문 위치는 `parser.js`의 `parallelDisplayParts`를 공유합니다. 보조 대사를 감싸는 바깥 큰따옴표만 생략하고, 내부 인용·입력 원문·나레이션·속마음은 보존합니다. 표시 순서를 바꿔도 같은 규칙을 적용합니다.
- 자동·이어쓰기·아래쓰기 판정은 `MosaicParser.parallelTranslationPlacement()`를 출력과 편집 투영이 함께 사용합니다. 괄호 안 공백과 숨긴 구분자의 원문 위치도 함께 보존합니다.
- 아카라이브 PC·모바일의 출력 색·크기·본문 줄간격 보호는 `renderer.js`의 `lockOutputTypographyForArca()`에서 처리합니다. 병행 묶음의 부모 스타일만 믿지 말고 자식에 직접 적용되는 외부 CSS도 검사합니다. 필요한 `!important`와 번역 보조색·축소 크기·내부 강조를 유지합니다.
- 줄간격은 내부 `lockBodyLineHeightTree()`가 본문 카드에서만 처리합니다. 명시된 값은 그대로 잠그고 그 아래 요소에는 `line-height:inherit !important`를 넣어 자식에게 직접 적용되는 외부 CSS를 막습니다. 작은 번역 문장·서식·소제목·메모 등에 별도 줄간격이 있으면 해당 값을 우선하며, 기본값 1.6으로 일괄 치환하지 않습니다. 코멘트 카드·표지·프로필·크레딧의 기존 처리와 저장값은 유지합니다.
- 크레딧 항목 구분선의 색은 `buildCredit()`의 `creditDivider`(`#e9e9e9`)에서 정합니다. `transparentOutput()`은 이 색과 본문 `[HR]`의 원래 색·농도를 보존하며, HR2·HR3·HR4는 기존 투명 규칙을 유지합니다.
- 크레딧 링크 밑줄은 표지 탭의 크레딧 배치 아래에서 표시·숨김을 선택하며 `advancedOn`과 독립적으로 적용합니다. 기본 ON인 `creditLinkUnderline`의 필드 이름과 스타일 저장 위치는 유지하고, 누락값은 `migrateStyleValues()`에서 기본값으로 복원하며 명시된 false 값은 유지합니다. 기존 텍스트 선택 동작에 `data-checked-value="show"`를 지정해 체크값 true를 표시로 연결하며, 구분선의 기존 true=숨김 의미는 보존합니다. `syncCreditControlState()`는 렌더러와 같은 URL 정규화 및 빈 항목 생략 기준으로 선택 가능 여부를 계산하고 값은 지우지 않습니다. 항목 구조 변경·복원과 크레딧 내용 변경을 반영하는 공통 렌더 전 컨트롤 동기화에서 함께 갱신합니다. 세부 프리셋·세부 전체 초기화·크레딧 표현·간격 초기화에서는 제외하고, 기존 설정 입력·히스토리·저장·크레딧 자동 활성화 경로를 공유합니다. `buildCreditLink()`는 밑줄을 링크 안쪽의 글자 span에 지정하고 링크 자체의 장식은 끕니다. 게시판에서 링크 태그의 style이 제거되어도 글자 밑줄은 유지하며, 우선순위 보호는 기존 `lockOutputTypographyForArca()`를 공유합니다. 일반 문구·꼬리말 링크·URL과 저장 키는 변경하지 않습니다.
- 프로필 줄바꿈은 `renderer.js`의 `buildProfileBlock()`에서 정합니다. 3인 한 줄과 5인 2+3은 `PROFILE_THREE_COLUMN_CARD_BREAKPOINT`의 카드 전체 폭 680px 기준입니다. `profileHorizontalInset`이 좌우 패딩·테두리를 빼서 실제 안쪽 경계를 계산합니다. 2열→1열은 `PROFILE_TWO_COLUMN_CONTENT_BREAKPOINT`의 안쪽 폭 400px 기준입니다. `styles.css`의 638·640·678·680px 컨테이너 조건도 함께 맞춥니다. 일반/붙임형·외곽선 여부에 따라 620px에서 3인 2+1·5인 2+2+1, 679px에서 2열, 680px에서 3인 한 줄·5인 2+3인지 확인합니다. 사진 접합선·모서리와 미리보기·출력 HTML도 비교합니다.
- 프로필은 기본 표현만 사용합니다. 미니·클래식의 인물 배경은 `buildProfileBlock()`의 `profileCardBg`에서 결정하며, 사진 배경과 포트레이트의 기존 규칙은 유지합니다. 프로필 구분선은 `profileDividerMinimal`, 표제 구분선은 `titleMinimal`로 결정하고 UI에는 구분선 — 표시/숨김으로 표시합니다.
- 프로필 기본 설정은 구분선·배치·배경·스타일 순서입니다. `styles.css`의 프로필 `.segmentedChoice` 공통 세 열에 구분선도 포함해 선택지 중심을 맞춥니다. 미니·클래식의 인물 기본 간격은 10px이며 상단 프로필의 사용자 간격 조절값을 더합니다. 포트레이트의 사진 접합·간격 규칙은 유지하고 `ui.js`의 `profileItemGapBasePx()`로 숫자 표시를 맞춥니다.
- 관계와 상황의 입력은 `#profileCommonGroup` 안의 `.profileCommonSection` 두 개로 묶습니다. 관계는 라벨·키워드, 상황은 라벨·요약 순서이며 작은 소제목과 간격으로 구분하며 소제목과 첫 입력행 사이는 6px로 둡니다. 바깥 제목에는 접기만 두고 각 소그룹의 `.profileCommonHead`에 초기화와 표시 스위치를 둡니다. `.profileCommonHead`와 입력행은 같은 설정 폼 그리드를 공유합니다. 조작 버튼을 두 번째 열 끝에 두어 스위치의 보이는 오른쪽 끝과 클릭 영역이 입력칸 밖으로 나가지 않게 맞춥니다. 인물 헤더의 접기 버튼 자리를 위한 빈 공간은 두지 않습니다. 내부 `.profileSubBody`는 별도 패딩 없이 기존 `PROFILE_ENTITY_CONFIGS`의 초기화·OFF 표시·입력 시 활성화 경로를 공유합니다. 관계 초기화는 라벨·키워드만, 상황 초기화는 라벨·요약만 바꾸며 입력 ID는 유지합니다. 중첩된 요약 textarea에도 기존 입력 스타일을 적용합니다. 키워드 라벨은 align-self: start와 --control-h 높이의 flex 정렬로 첫 입력줄 중앙에 맞춥니다. 요약 라벨은 위쪽 패딩 8px를 두고 나머지 라벨과 입력 폭은 유지합니다.
- 개별 표시값은 `profileRelationshipOn`·`profileSituationOn`이며 `WORK_BOOLEAN_DEFAULTS`에서 둘 다 true로 관리합니다. `MosaicState.savedProfileCommonVisibility()`는 명시한 개별 값을 우선하고 누락값에만 구버전 `profileCommonOn`을 적용합니다. 상태 검증·초안 준비·UI 작업 적용·렌더러는 이 변환을 공유합니다. 새 작업과 백업에는 개별 두 값만 저장하고 기존 저장 키·컨테이너·복원 버전은 유지합니다.
- 관계·상황 라벨은 `profileRelationshipHeading`·`profileSituationHeading`입니다. 기본값은 `state.js`의 `WORK_FIELD_DEFAULTS`에서 관리하며, `WORK_FIELDS`에 등록해 초안·보관함·실행 취소·HTML 복원에서 함께 수집합니다. 누락값만 기본값으로 채우고 빈 문자열은 유지합니다. 입력창과 가져오기에서 최대 80자를 허용합니다.
- `renderer.js`는 내용이 있는 관계·상황 상자에만 라벨을 출력하고 빈 라벨은 생략합니다. 라벨은 HTML을 이스케이프한 일반 텍스트이며 `data-mosaic-profile-field`로 미리보기 편집에 연결합니다. `decoratePreviewProfileEditors()`의 라벨 편집은 `plainText`를 사용해 별표·괄호 등을 서식 문법으로 해석하지 않습니다. 기존 `commitPreviewInlineFieldEdit()`의 입력 이벤트 경로로 입력창·렌더·히스토리·저장을 갱신합니다. 새 저장소나 별도 이벤트 경로를 추가하지 않습니다.
- 역할 라벨(`profileCharRole`·`profileUserRole`·추가 인물의 `Role`)도 평문 경로를 사용합니다. 공통 편집 함수는 입력창의 `maxlength`를 확인합니다. 평문은 제한 안에서 반영하고 서식 원문은 중간에서 자르지 않도록 초과한 새 입력을 거절합니다. `maxlength`가 없으면 제한을 적용하지 않으며, 구버전의 긴 값은 줄여 수정할 수 있습니다.
- 표제의 구분선과 배경 선택지는 `#titleGroup .segmentedChoice`의 두 열을 공유합니다. 두 그룹은 우측 정렬하고 첫 열은 문구 폭, 둘째 열은 64px, 열 간격은 14px로 중심을 맞춥니다. 라벨 위치의 세 선택지는 기존 배치를 유지합니다.
- `coverSectionDividerEnabled(settings, kind)`는 선의 표시를 판정하며 `coverDividerCss()`·`appendCoverDividerLine()`이 길이와 위치를 표현합니다. 연결형에서 구분선 생략 시 아래 안쪽 여백은 공통 `COVER_DIVIDER_OMIT_PADDING`을 기준으로 줄입니다. 기본 간격에서는 8px이며 좁게/넓게 설정에서는 기존 간격 배율을 따릅니다. 독립 프로필은 생략 값과 관계없이 기존 여백을 유지합니다. 사진으로 채운 붙임형 프로필처럼 바깥 패딩이 0이면 추가로 줄이지 않습니다. 이어보기·각진 테마와 사진 접합면의 마지막 보정 규칙을 유지합니다.
- 미리보기의 `addPreviewOptionToggleButton()`은 표제·프로필 구분선을 연결합니다. 사진 배경 표제는 `data-mosaic-image-background`를 읽어 버튼을 만들지 않습니다. 구분선 버튼에는 `_mosaicDividerAtBottom`을 붙여 아래 경계에 중심을 맞춥니다. `previewControlGeometry()`가 좌표를 읽고 `positionPreviewControls()`가 복사 버튼을 대상 카드 묶음 상단의 8px 위치에 먼저 고정합니다. 구분선은 원래 경계에서 시작하되 복사 버튼과 겹치면 아래로 옮기고, 다른 조작 버튼은 그 자리를 피합니다. 꼬리말의 `_mosaicFooterTextCenter`는 패딩을 제외한 글줄 중심을 사용하고 `_mosaicHideWhenCardClosed`는 마지막 카드가 닫히면 버튼을 숨깁니다. 좌표와 속성은 출력하거나 저장하지 않습니다. 표지선 길이 입력은 `syncDividerLengthControlState()`에서 두 구분선 설정을 확인합니다.
- 렌더러의 `data-mosaic-profile-divider-available`은 설정을 바꿔 표시할 내부 구분선이 있는지를 나타냅니다. 독립 프로필과 선을 제거하는 사진 접합면은 false로 표시하며, 미리보기는 이 값과 다음 영역의 존재를 확인해 버튼을 만듭니다. 사용자가 생략한 연결형 구분선은 버튼을 남깁니다. 구분선 표시는 `−`, 생략은 `createPreviewDividerToggleButton()`의 12px SVG로 표시합니다. 가로선·빗금의 두께는 1.1이며 표제·프로필·카드 제목 버튼이 공유합니다. 이 속성은 다른 미리보기 메타데이터와 함께 출력 시 제거되며 저장 필드를 추가하지 않습니다.
- 일반 표제 뒤에 `data-mosaic-photo-profile-top` 프로필이 틈 없이 붙으면 `resolveCoverProfileBoundary()`가 `titleDividerUnavailable`을 반환합니다. `finalizeCoverProfileBoundaries()`가 양쪽 접합선을 정리하고 `data-mosaic-title-divider-available=false`를 붙입니다. 이어보기의 접기 본문 간격도 같은 경계 판정으로 기본값을 유지합니다. 이 경우 `titleBottomPaddingPx()`의 기본 여백을 유지하고 미리보기는 가용성 표식을 읽어 표제 구분선 버튼을 만들지 않습니다. 사진 배경 표제의 기존 높이와 일반 프로필의 구분선 조작은 유지합니다. 상단 사진 표식은 관계·상황 설명 유무와 분리하며 기존 하단 사진 접합 판정은 유지합니다. 이 표식은 게시용 HTML에서 제거됩니다.
- `photoFollowsProfile`은 연결된 최상단 프로필 다음에 대표 이미지나 사진 배경 표제가 오는지를 판정합니다. 이때 구분선 가용성을 false로 만들고 생략에 따른 아래 여백 축소를 건너뜁니다. 이어보기의 선 보정도 같은 가용성 표식을 사용합니다.
- `createPreviewControlButton()`과 `setPreviewControlIcon()`은 복사·이동·구분선·꼬리말 및 복사 성공/실패 SVG를 공유합니다. 선 두께는 1.1, 구분선 크기는 12px, 나머지는 14px입니다. `.previewControlIcon`은 포인터 이벤트를 받지 않으며, 버튼 영역 27px와 접근성 이름은 유지합니다. 기본 색은 `--help-ink`이고 호버·포커스·복사 결과 색은 기존 경로를 사용합니다. `previewControlGeometry()`는 기본 왼쪽·PC 반전 오른쪽을 계산하며 `styles.css`의 미리보기 바깥 여백도 같은 방향을 따릅니다. `decoratePreviewOptionButtons()`는 첫 표시 카드 제목에만 전역 구분선 버튼을 만듭니다.
- 자동번호의 기본 형식은 `MosaicState.DEFAULT_STYLE.foldAutoNumberStyle`의 `arabic`입니다. HTML 선택지와 스키마 순서는 `arabic`·`roman`이며, 설정 수집기의 기본 경로와 렌더러의 누락값도 같은 기본값을 씁니다. 자동번호 ON/OFF 기본값은 바꾸지 않습니다. 저장된 명시적 `arabic`·`roman` 값은 그대로 복원하고, 작성한 제목에는 자동번호를 덮어쓰지 않습니다.
- `ui-library.js`의 `advancedResetBtn`은 `resetAdvancedControlFields()`에 세부 조정값만 전달합니다. 적용 스위치 `advancedOn`은 초기화 목록에서 제외하므로 ON 상태로 초기화해도 계속 ON을 유지합니다. 전체 디자인의 `resetDefaultsBtn`은 기존처럼 전체 기본값을 적용합니다.
- 프로필 구분선의 `profileDividerMinimal`은 기존 저장 컨테이너 안의 선택적 불리언입니다. `savedProfileDividerMinimal()`은 이 값만 읽고 누락값은 기본으로 처리합니다. 폐기된 표현 옵션은 읽거나 새 작업에 저장하지 않습니다. 명시한 구분선 값과 기존 저장 키·복원 버전은 유지합니다.
- `createPreviewSourceEdits`는 본문·메모·코멘트와 검색 대치의 변경안을 계산합니다. 위치·표시 글자 치환은 `createSourceMapping`을 공유합니다.
- `applySourceChanges`는 모든 변경안의 연결과 현재 원문을 먼저 확인한 뒤 입력창·작업 기록·입력 이벤트 또는 일괄 갱신을 처리합니다. 직접 편집의 `applyPreviewSourceChange`도 이 경로를 사용합니다. 계산 함수에 포커스·렌더·저장 코드를 넣지 않습니다.
- 작업 전체 복원 전에는 `discardActiveDirectEdit()`로 미확정 편집을 종료합니다. 이전 편집기의 `blur`가 복원한 내용을 덮지 않도록 유지합니다.
- 병행 제외·다시 적용은 선택 도구막대에서 `changeParallelOccurrences`로 연결합니다. 글자 일부를 선택해도 원문·번역 묶음 전체가 대상입니다.
- `bindOutputRuleInteractions`의 일반 클릭과 `showOutputRulePopover`는 치환·삭제 예외를 처리합니다. 병행 제외 클릭 팝업을 다시 추가하지 않습니다.
- `parallelExclusions`·`outputRuleExclusions`의 저장 구조와 원문 범위 계산을 공유합니다.
- 컨트롤 동기화 캐시는 `createControlSync`가 관리합니다. 복원 시 `invalidateControlSync()`를 사용하고 캐시 객체를 직접 수정하지 않습니다.

## 보관함 저장 경로

보관함 창 열기·닫기는 `app.js`의 `setArchiveDrawerOpen()`이 담당합니다. 닫기 클릭의 `detail`이 양수인 포인터 입력에만 `pointerClose`를 전달합니다. 이 경우 열기 버튼에 포커스를 강제로 돌리지 않고, 일시적인 `archivePointerClosed` 클래스로 잔여 호버와 색상 전환을 억제합니다. 다음 포인터 이동·누르기·키보드 입력·다시 열기에서 해제하고 관련 리스너도 제거합니다. 키보드 클릭·Esc·기존 프로그램 호출의 포커스 복귀는 보존합니다. 저장 상태·타이머·전역 입력 모드를 추가하지 않습니다.

`storage.js`는 기존 `mosaic-log-archive-v1` 데이터베이스의 내부 버전 2를 사용합니다. 로컬 파일의 기존 경로별 DB 이름은 보존하고, 선택한 DB를 공통 참조로 이어 사용합니다. `archiveIndex`에는 ID·이름·저장 시각·캐릭터명·수정 버전·추정 크기를, `archiveEntries`에는 같은 ID와 수정 버전·로그 한 개의 JSON 문자열을 저장합니다. 카드·본문·설정은 로그 한 개의 내용 안에서 함께 보존합니다.

`archives`의 기존 `logGenSlots_v1` JSON과 이전 localStorage 원본은 지우거나 덮어쓰지 않습니다. 이관 상태는 `logGenSlots_v1:state`와 `logGenSlots_v1:split` 내부 레코드로 관리하며 초안·프리셋의 저장 경로는 유지합니다. 정상 JSON 백업은 기존 배열·항목 형식을 사용합니다.

첫 접근에서 기존 IndexedDB 원본을 우선하고, 원본과 이관 이력이 모두 없을 때만 localStorage를 읽습니다. 전체 항목을 검증한 뒤 두 새 저장소와 이관 완료 기록을 같은 트랜잭션에서 커밋합니다. 용량 부족·요청 실패·중단 시 새 항목과 완료 기록을 함께 되돌리며 다음 접근에서 다시 시도합니다. 손상·중복 항목이 있는 원본은 부분 이관하거나 자동 정리하지 않고 읽을 수 있는 항목과 원본 백업 경로를 유지합니다. 이관 중에는 원본과 새 자료가 함께 남으므로 추가 저장 공간이 필요합니다.

구버전 IndexedDB 연결은 버전 변경 시 닫힙니다. 내부 버전 1을 요청하는 구버전 코드는 새 저장소에 쓰지 못하며 새 화면으로 새로고침해야 합니다. 닫히지 않는 연결이 업그레이드를 막으면 오류를 표시합니다. 구버전이 localStorage에 쓴 자료는 별도로 남기고 변경 안내만 표시합니다. 자동 병합으로 삭제한 항목을 되살리지 않습니다.

### 로컬 파일의 보관함 참조

- 기존 경로별 DB는 이동·복사·삭제하지 않음. `mosaic-log-archive-locations-v1`의 `locations`에 기존 `SLOT_KEY`로 선택한 DB 이름만 기록.
- 같은 브라우저 저장 영역에서는 HTML 경로가 바뀌어도 선택한 DB 사용. HTTP 보관함의 DB 이름·저장 키·JSON 배열 형식 유지.
- 참조가 없고 기존 DB가 하나면 그대로 사용. 여러 개면 `StorageSourceChoiceError`로 새 보관함 생성을 멈추고 `activateArchiveSource()`의 명시적 선택 대기.
- 참조 결정은 별도 트랜잭션으로 충돌 확인. 이미 결정한 보관함을 다른 초기화 요청으로 교체하지 않음.
- 선택한 DB가 사라지면 이전 localStorage를 자동 이관하지 않음. JSON 가져오기 확인 후 `restoreMissingArchive()`가 새 DB·본문·완료 표식을 하나의 버전 변경 트랜잭션으로 복원.
- DB 목록 API가 없으면 같은 경로의 기존 DB 또는 이미 선택한 DB만 사용. 다른 경로의 DB를 확인하지 못한 상태에서 빈 DB를 자동 생성하지 않음. 브라우저·프로필·저장 영역이 다르면 참조 공유를 보장하지 않음.

### 이전 원본 확인과 복구

`readArchiveRecoverySources()`는 현재·이전 경로의 조각로그 DB와 localStorage 원문을 각각 읽습니다. `openExistingArchiveDatabase()`는 새 DB 생성 요청을 중단하며 저장소 버전 업그레이드·자료 이관을 하지 않습니다. 참조 메타데이터를 읽지 못해도 접근 가능한 원본의 백업을 시도합니다.

`readArchiveRecoveryBackup()`은 원본 레코드·이전 JSON·활성 원본·조회 오류를 별도 복구 자료로 내보냅니다. UI는 `이전 보관함` 안의 `분석용 TXT 내보내기`로 제공하고 직접 복원 불가는 title에 둡니다. `archiveSourceBackup`은 별도 설명 없이 낮은 강조 버튼만 표시합니다. 원본 행의 작업 버튼과 함께 기존 덮어쓰기의 테두리 없는 기본·호버 스타일을 공유하고 색 혼합 미지원 시에는 기존 중립 배경을 사용합니다. 정상 내보내기 안내는 공통 `setStatus`의 3초 타이머로 지우며, 불완전 백업·조회 실패 안내는 지우지 않습니다. 기존 버튼 노드는 목록 재조회에서도 유지하며, 조회에 실패해도 백업 진입점을 제거하지 않습니다. `readSlotsBackup()`의 반환 형식과 정상 전체·선택·분할 내보내기는 유지합니다.

`ui-library.js`의 `renderArchiveSources()`는 기존 내보내기 메뉴와 보관함 행을 재사용합니다. 사용 보관함 선택과 목록 조회가 성공하면 `closeArchiveSources()`로 원본 목록을 접습니다. `이전 보관함`에서 다시 열 수 있으며, 다른 경로의 DB가 존재한다는 이유만으로 안내를 반복하지 않습니다. 실제 이전 저장소 변경·확인 실패 안내는 유지합니다. 선택을 기다리는 중 사용자가 목록을 새로 열었다면 이전 요청으로 새 목록을 접지 않습니다.

원본 영역의 상단에는 `slotSourceSummary`와 `archiveSourcesCloseBtn`을 둡니다. `archiveSourceSummary()`는 현재 목록에 없는 ID를 이전 원본 전체에서 중복 없이 세며, 조회·선택 미완료 상태를 0개로 표시하지 않습니다. `slotSourceItems`만 스크롤하고 요약·닫기는 목록 밖에 유지합니다. 닫기 버튼도 기존 공통 닫기 경로와 포커스 복귀·대기 응답 무효화를 사용합니다.

`archiveSourcesCloseBtn`은 문자 `×` 하나만 표시합니다. 가상 요소로 교차선을 더하지 않으며 누락 개수에 따라 다른 아이콘을 만들지 않습니다. 일반 보관함 창의 기존 장식형 닫기 버튼은 유지합니다.

`addMissingArchiveSource()`는 최신 원본과 현재 목록을 다시 읽고 확인 후 없는 ID만 추가합니다. 같은 ID의 다른 내용은 자동 덮어쓰지 않으며 이전 DB도 수정하지 않습니다. `slotStorageNotice`는 저장소 안내, `slotImportStatus`는 작업 결과를 담당합니다. 완료 타이머나 성공 문구로 미해결 저장소 안내를 지우지 않습니다.

| 읽기 API | 용도 |
|---|---|
| `readSlotIndex()` | 목록·검색·정렬·선택용 정보만 읽기 |
| `readSlot(id)` | 해당 로그 내용과 최신 수정 버전 읽기 |
| `readSlotsForIds(ids, allowPartial)` | 선택 내보내기·선택 삭제에 필요한 로그만 읽기 |
| `readSlots(allowPartial)`·`loadSlots(allowPartial)` | 전체 백업과 기존 API를 위한 내용 읽기 |

조회 결과는 `{slots, raw, bytes, issue, notice, source, missing}`입니다. 목록 조회는 전체 JSON을 만들지 않으며 `raw` 대신 로그별 길이를 합한 `bytes` 추정치를 사용합니다. 추정치는 목록 정보·이관 전 사본·브라우저 실제 할당량을 포함하지 않습니다. UI는 해당 조회의 진단만 사용하고 오래된 목록 응답은 무시합니다. 성공한 재조회는 자신이 남긴 오류만 지우며 다른 작업 완료 문구는 보존합니다.

`saveSlots(next, sourceList)`는 읽은 배열의 비공개 스냅샷으로 추가·수정·삭제 대상을 계산합니다. 목록 정보만 있는 기존 항목은 유지하고 내용이 있는 변경 항목만 직렬화합니다. 변경 대상의 수정 버전과 새 ID의 부재를 같은 트랜잭션에서 확인한 뒤 목록·내용·순서·용량 정보를 함께 갱신합니다. 서로 다른 로그의 동시 변경과 새 항목은 유지하며 같은 로그의 오래된 변경은 거절합니다. 요청 성공이 아니라 트랜잭션 완료 후에만 저장 성공을 반환합니다. 읽지 않은 배열이나 부분적으로 읽힌 자료는 일반 저장의 기준으로 사용하지 않습니다.

`slotReadToken(list)`은 해당 조회 범위의 되돌리기 기준입니다. 대사·본문 작업 히스토리에 보관함 전체를 복제하지 않고 덮어쓴 로그만 이전 내용과 수정 버전을 보관합니다. `restoreStoredValue(SLOT_KEY, previousToken, writtenToken)`은 같은 로그가 다시 바뀌었으면 되돌리기를 거절하고 다른 로그의 후속 변경은 유지합니다. 기존 `slotReadSnapshot()`·문자열 되돌리기 API도 유지하되 전체 문자열 되돌리기는 전체 버전을 함께 확인합니다.

`loadCurrentSlot()`은 클릭한 ID의 최신 내용만 조회합니다. 삭제된 항목은 안내 후 목록을 갱신하며, 뒤에 누른 항목을 우선합니다. 조회 중 입력·한글 조합·작업 변경·선택 모드 전환·보관함 닫기가 발생하면 적용을 취소합니다. 적용과 실행 취소 기록은 기존 작업 교체 경로를 유지합니다.

이관 기록이 있는데 현재 자료가 없으면 구본을 자동 재표시하지 않습니다. 현재 두 저장소가 모두 비었을 때만 JSON 가져오기에서 확인 후 복원할 수 있으며, 다른 탭이 먼저 복원하면 덮어쓰지 않습니다. 이관 기록까지 모두 지워진 상태는 최초 사용과 구분할 수 없어 이전 저장소에서 이관한 자료임을 안내합니다. 이전 저장소 비교값은 변경 안내용이며 무결성 검증이나 완전한 동기화 수단이 아닙니다.

`readSlotsBackup()`은 현재 전체 문자열, 이관 전 원본, 이전 localStorage 사본, 현재 남은 복구 레코드를 구분합니다. 정상 JSON 내보내기는 검증된 기존 배열 형식을 유지합니다. 현재 항목이 빠졌거나 손상되어 완전한 문자열을 만들 수 없으면 `복구자료.txt`에 현재 목록과 읽을 수 있는 원시 레코드를 보존하고 불완전할 수 있음을 표시합니다. 이 파일은 정상 보관함 JSON과 구분하며 자동 가져오기 대상으로 사용하지 않습니다. 오래된 원본을 최신 백업으로 표시하거나 읽기 실패를 빈 백업으로 처리하지 않습니다.

보관함·색상 프리셋의 이름은 `MosaicState.validStoredName()`으로 저장·읽기·가져오기에서 함께 검증합니다. 가운데 탭 등 제어 문자가 있는 이름은 저장 전에 거절합니다. 보관함 100자·프리셋 80자와 기존 저장 키·JSON 구조는 유지합니다.

보관함 항목의 이름·ID·작업·저장 시각은 `MosaicState.inspectSlotRecord()`에서 함께 검증합니다. 저장소 읽기와 JSON 가져오기가 이 규칙을 공유하며, 이전 ID 생성과 원본 추가 필드 보존은 저장 계층에 남깁니다. `readJSONImportFile()`은 파일 읽기·JSON 파싱·한도·중복 검사를 처리하고 결과 또는 오류 종류를 반환합니다. UI는 오류 표시와 검증된 항목의 병합·저장만 담당합니다.

`partitionJSONBackup()`은 실제 들여쓰기 JSON의 UTF-8 바이트와 항목 수를 함께 계산합니다. 전체·선택 내보내기도 가져오기 한도를 넘으면 분할하며, 명시적 보관함 분할은 10개 기준을 추가 적용합니다. 보관함 파일 한도는 32MB·200개, 프리셋은 512KB·100개입니다. 단일 항목이 한도를 넘으면 복원할 수 없는 파일을 만들지 않고 안내합니다. 모든 항목의 분할 가능 여부를 먼저 확인하며 원본 저장소는 변경하지 않습니다.

HTML 복원은 `readRestoreStateFile()`이 파일 앞 32MB 이내에서 복원 메타데이터의 끝까지 나누어 읽고 검증합니다. 출력 HTML 전체를 읽거나 실행하지 않습니다. 저장할 때도 복원 정보가 같은 한도 안인지 확인합니다. 초안 복원은 과거 예시 문구로 원본을 삭제하지 않으며 기존 공개 식별 함수와 저장 형식은 보존합니다.

미리보기 검색의 강조·현재 대치·전체 대치는 `searchSourceMatches()`의 후보와 원문 범위를 공유합니다. `exactText` 옵션으로 검색어 공백을 보존하고 여러 줄 괄호 병행은 직접 편집과 같은 `parallelBodyProjection()`을 사용합니다. 생성된 구분자와 원문 연결을 확인하지 못한 블록은 대치하지 않습니다. 접기 내부와 출력 숨김 카드의 기존 전체 대치 범위는 유지합니다. 입력·범위·설정이 바뀌면 후보를 다시 계산하며 검색 후보는 저장하지 않습니다. 선택 서식의 기존 공백 정리는 유지합니다.

`ui-library.js`는 HTML 파일·보관함·현재 작업 초기화·표현 선택·테마·프리셋의 이벤트를 각각 등록합니다. 파일 복원·가져오기·저장·내보내기는 별도 동작 함수가 맡습니다. `app.js`도 초안·기록·단축키·화면 설정·폭 조절·보관함 서랍·탭·본문 도구·출력·문서 도구별로 등록하며 기존 등록 순서를 유지합니다. 접기 상태 저장과 전체 화면 미리보기 폭 전환은 공통 처리를 사용합니다.

## 작업 안내 갱신

`ui.js`의 `setFeedbackStatus(target, message, state, duration)`이 인라인 작업 안내의 문구·상태·자동 닫힘을 관리합니다. 공개 호출은 `MosaicUI.feedback.status`, 보관함·프리셋 부품은 주입된 `host.setStatus`를 사용합니다. 대상은 요소 또는 기존 ID이며 상태는 `info`·`pending`·`success`·`error`입니다. 상태·타이머는 저장 자료에 포함하지 않습니다.

같은 위치에 새 안내를 쓰면 이전 타이머와 인라인 색상을 제거합니다. 자동 닫힘은 완료·일반 안내에만 지정하며 실패 안내는 유지합니다. 직접 `style.color`나 별도 타이머로 덮어쓰지 않습니다. 복사의 최신 요청과 HTML 복원의 기존 요청 번호는 해당 작업에서 관리합니다. 초안·이미지·접힌 요약의 기존 상태 소유권은 유지합니다.

프리셋 목록의 `ready`·`empty`·`error`는 `renderPresetList()`가 관리합니다. `updateOverwriteBtn()`은 적용 중 표시와 목록 읽기 실패를 함께 확인해 개수 표시를 결정합니다. 결과 영역은 최초 자료 없음·검색 결과 없음·읽기 실패를 다른 문구로 구분하며 별도 저장 필드를 만들지 않습니다.

## 모바일 Safari 호환성

iOS 15.8 Safari는 정규식 lookbehind를 지원하지 않습니다. 이 문법을 정규식 리터럴에 넣으면 버튼을 연결하기 전에 JS 파일 전체가 파싱에 실패합니다.

강조 범위는 `MosaicState.emphasisMatches(text, combined)`에서 이전 문자를 직접 확인합니다. `combined`가 참이면 `***굵은 강조***`도 함께 찾습니다. 미리보기 서식과 글자 수 계산은 `MosaicParser.formatMatches(format, text)`를 사용하며 원문의 인덱스와 기존 캡처 그룹을 보존합니다.

기존 `MosaicUI.FMT_RE`는 유지하지만 구형 Safari에서는 강조 후보를 찾는 대체 정규식이 제공됩니다. 새 코드에서 `.source`를 재컴파일하지 말고 `formatMatches`로 실제 서식 범위를 구합니다. PC의 모바일 화면 검사와 Safari 문법 호환성 검사는 별도로 진행합니다.

스위치의 체크박스는 투명하게 두고 라벨 전체를 덮습니다. 장식 트랙은 `pointer-events: none`으로 두어 실제 체크박스가 터치와 키보드를 처리합니다. `color-mix` 미지원 환경에서는 `@supports` 대체 스타일로 손잡이와 포커스 표시를 유지합니다.

대체 CSS는 원래 ON/OFF 선택자와 같은 우선순위로 적용합니다. `var()`가 포함된 비지원 함수는 계산 시 무효가 되어 더 낮은 우선순위의 대체 선언을 가릴 수 있습니다. 항목 헤더의 강조 배경과 테마 카드 모양 영역의 테두리·선택 배경은 의사 요소로 색과 불투명도를 표현하며, 장식층은 터치를 가로채지 않습니다. 호환성을 모사할 때는 `color-mix()`를 비지원 함수 이름으로 바꿔 검사합니다. 관련 선언을 삭제하는 검사만으로는 이 문제를 재현할 수 없습니다.

테마의 호버 미리보기는 `ui-library.js`의 `bindThemeHoverPreviewList`에서 마우스 `pointerover`·`pointerout`만 처리합니다. 터치에서 발생하는 합성 `mouseover`로 미리보기를 다시 그리지 않습니다. 추천 팔레트는 Safari의 버튼 내부 flex 배치에서도 폭이 줄지 않도록 자식 폭을 명시합니다.

전체 화면 아이콘은 카드 편집의 `cardFullscreenIcon`, 미리보기·코드 보기의 `fullscreenIcon` SVG입니다. 동일한 네 모서리 경로를 사용하고 크기는 `styles.css`에서 조정합니다. 미리보기 위쪽 버튼의 SVG는 13px이며, 버튼의 flex 정렬로 좌우 전환 아이콘과 높이를 맞춥니다. 카드 도구모음의 전체 화면 SVG는 PC 10px, 620px 이하에서는 13px이며 누르는 영역은 유지합니다.

카드 도구모음의 복제 아이콘은 `.duplicateCardBtn .cardActionIcon`의 글자 크기로 조정합니다. PC는 13px, 620px 이하 모바일 배치는 16px이며 버튼 영역과 간격은 유지합니다.

## 모바일 입력과 화면 위치

`ui.js`의 `positionSyncEnabled()`는 `createPreviewLayout().isStackedLayout()`을 공유하여 620px 이하에서 자동 위치 연동을 중지합니다. 화면 폭이 이 경계를 넘으면 예약된 자동 이동을 취소하고 표시 상태를 갱신합니다. PC의 `positionSyncOn` 체크값과 `mosaicPositionSync_v1` 저장값은 변경하지 않으며, PC 폭으로 돌아오면 기존 설정을 적용합니다. 모바일의 위·아래 이동 버튼과 미리보기 편집 내용의 반영은 유지합니다.

이탈 저장은 `app.js`의 `saveDraftBeforeLeaving()`이 담당합니다. `visibilitychange`의 숨김 상태·`pagehide`·`beforeunload`에서 `MosaicUI.preview.commitActiveEdit()`로 현재 미리보기 편집을 확정한 뒤 기존 초안 저장을 호출합니다. UI 부품의 `commitActiveDirectEdit()`는 평소 blur 경로를 사용합니다. 복원용 `discardActiveDirectEdit()`와 혼용하지 않습니다.

선택 도구막대는 `ui-preview-edit.js`의 `readPreviewSelection()`에서 원문 범위를 읽고 `syncPreviewSelection()`에서 화면에 반영합니다. `schedulePreviewSelection()`은 선택 변경·터치·마우스 종료를 모으며, 서식·치환 제외·병행 제외는 `syncSelectionForAction()`으로 현재 선택과 원문을 다시 확인합니다. 터치 선택 손잡이의 이동을 `mouseup`만으로 처리하지 않습니다.

탭별 스크롤은 `app.js`의 `rememberTabScroll()`·`restoreTabScroll()`이 관리합니다. `workspaceUsesPageScroll()`의 680px 경계를 기준으로 모바일은 문서, PC는 사이드바 위치를 따로 기억합니다. 짧은 탭을 선택해도 설정 영역이 화면 위로 사라지지 않게 복원 범위를 제한합니다.

보관함의 배경 잠금은 `syncArchiveScrollLock()`과 `styles.css`의 `archiveScrollLocked`가 처리합니다. 모바일에서는 문서 루트의 스크롤을 막고 body를 이전 위치에 고정합니다. 목록 자체의 스크롤은 유지합니다. 닫거나 PC 폭으로 바꾸면 위치·CSS 변수를 복원하며, 다시 열 때 이전 복귀 프레임을 취소합니다. 이 상태와 전체 화면의 `fsLock`을 합치지 않습니다.

## 모바일 화면 이동 수정하기

`createMobilePanelNavigation()`은 세로 배치에서 우하단 이동 버튼과 임시 스크롤 위치를 관리합니다. 620px 분기는 기존 `createPreviewLayout().isStackedLayout()`을 공유합니다. `ui.js`는 이벤트 등록·세로 배치 판정·화면 요소·미확정 렌더 반영만 주입합니다.

`editorOffset`과 `previewOffset`은 각 구역 시작점에 대한 상대 스크롤 위치입니다. 버튼을 누를 때 떠나는 구역의 위치를 기록하고, 반대 구역에서 직전에 보던 위치로 이동합니다. 탭 전환·본문 입력 펼치기·특정 카드 이동은 하지 않습니다. 구역 위쪽이 화면 안에 남아 있는 경우도 복원하도록 음수 상대 위치를 보존합니다. 원문·위치 연동 체크값·저장 형식은 바꾸지 않습니다. 전체 작업을 바꾸면 `applyWorkState()`가 이동 예약과 이전 위치를 초기화하며, 돌아온 입력창에 자동 포커스를 주지 않습니다.

PC 일반 미리보기는 `#previewArea`의 좌우 바깥 여백을 각각 42px로 맞춰, 설정 패널을 제외한 미리보기 영역의 중앙에 카드를 둡니다. 기존 52px+32px의 총합 84px를 유지하여 카드가 사용할 수 있는 가로 폭은 바꾸지 않습니다. 좌우 반전에서도 같은 대칭 여백을 사용하며, 조작 버튼은 기존처럼 카드의 해당 측면에 배치합니다.

`createPreviewLayout()`의 `syncPreviewToolbarRows()`는 실제 도구모음 안쪽 폭과 버튼의 자연 폭을 비교해 한 줄·두 줄·설정 메뉴를 선택합니다. 측정 중에만 `previewToolbarMeasuring`으로 묶음의 축소·줄바꿈을 막으며, 두 줄은 공유하는 각 열의 최대 폭을 합산합니다. 두 줄에도 들어가지 않으면 `previewToolbarCompact`를 적용해 제목·`previewOptionsBtn`과 필요한 접기 조작만 남깁니다. 기존 `.previewTools`를 메뉴 패널로 사용하므로 버튼을 복제하거나 이벤트·저장값을 따로 만들지 않습니다. 접기 조작은 좁은 배치에서 같은 패널의 첫 항목으로 옮기고 넓은 배치에서 `.previewHeaderLeft`로 돌려놓습니다. 필요 폭은 실제로 잰 제목·접기·스타일·보기 묶음과 간격을 합산하므로 현재 부모에 영향을 받지 않습니다. 요소 이동은 부모가 달라질 때만 수행하고 보이는 활성 버튼의 포커스를 보존합니다. 축약 도구모음은 접기 카드 유무와 관계없이 한 줄 높이를 사용합니다. 열림 상태는 일시적인 클래스와 `aria-expanded`로 관리하고 바깥 클릭·포커스 이탈·Esc로 닫습니다. 떠 있는 도구모음의 원래 자리 높이도 같은 배치 기준으로 보존하며, 화면에 남은 위·아래 공간에 따라 메뉴 방향과 최대 높이를 정합니다. 스크롤로 띄운 좁은 배치의 `previewToolbarMenuOnly`는 제목과 더보기를 숨기고 기존 버튼 목록을 바로 표시합니다. 원래 자리 높이를 잴 때는 이 클래스만 잠시 제거해 상단 배치 높이를 보존하며, 화면 높이에 맞춰 팝업 자체를 스크롤합니다. 키보드 진입은 실제로 보이는 활성 버튼에 포커스를 주고 Esc는 목록 전체를 닫습니다.

모바일 세로 배치의 일반 미리보기는 `styles.css`의 620px 이하 규칙에서 좌우 바깥 여백을 각각 48px로 맞춥니다. 왼쪽 조작 버튼을 위한 공간만큼 오른쪽도 확보하여 카드 자체가 화면 중앙에 오도록 합니다. 좌우 반전 상태에도 같은 규칙을 적용하며, 조작 버튼의 위치·크기와 카드 내부 여백·저장한 폭·출력 HTML은 유지합니다.

모바일의 `--mobile-preview-tool-clearance`는 560px 이하에서 116px, 561~680px에서 124px입니다. 고정 목차와 화면 이동 버튼의 높이·하단 위치에 12px 여유를 더한 값입니다. 일반 미리보기의 바깥 아래 패딩과 조작 버튼의 `scroll-margin-bottom`에 safe-area와 함께 적용해, 짧은 마지막 카드에서도 꼬리말 버튼을 고정 도구 위로 스크롤할 수 있게 합니다. 전체 화면과 게시용 HTML의 여백에는 적용하지 않습니다.

아이콘은 `index.html`의 `mobilePanelSwitch`와 `previewSyncIcon`에서 정합니다. `styles.css`에서 SVG 크기·선 두께와 44px 터치 영역을 관리합니다. 모바일 헤더는 불투명한 `var(--bg-panel)`을 사용하며, `color-mix`를 지원하지 않는 환경에도 기본 배경색이 남도록 유지합니다. PC와 680px 경계, 긴·짧은 미리보기, 다른 탭·집중 모드·전체 화면·작업 복원을 함께 확인합니다.

모바일 이동 버튼은 아래·위 화살표만 표시하며, 마우스 호버·키보드 포커스에도 44px 크기를 유지합니다. 화면에 표시하는 문구와 `title` 툴팁은 없고, 이동 대상에 맞춘 `aria-label`은 유지합니다.

## 긴 본문 성능 경로

- 작업 기록의 `cloneHistoryValue()`는 정규화된 작업 모델의 배열·일반 객체를 복제하고 불변 문자열은 공유합니다. 이 함수에 DOM·Date·함수·순환 참조를 넣지 않습니다. `historyValueEqual()`은 원본 필드·카드·제외 내역의 값과 키 순서를 비교하며 본문 전체를 JSON으로 재인코딩하지 않습니다. 저장 직렬화와 저장 형식은 기존 경로를 유지합니다.
- 본문 카드의 바깥 여백은 `assembleBody(..., true)`에서 첫·마지막 출력 블록에만 `trimCardBodyEdgeMargins()`를 적용합니다. 일반 `assembleBody()` 호출의 반환 동작은 유지합니다. 접기·인용의 내부 여백과 줄간격 보호는 기존 렌더 경로를 사용합니다.
- `stripEditorOutputMetadata()`는 직전 입력 문자열과 결과 한 쌍을 재사용합니다. 두 문자열의 길이 합계가 6,000,000을 넘으면 캐시를 보관하지 않습니다. 입력이 달라지면 기존 DOM 변환을 다시 수행하며, 이미지 URL 복구도 이 입력에 포함된 자료만 사용합니다. DOM을 캐시에 넣지 않습니다.
- 평문 부분 갱신은 화면에 붙이지 않는 비교용 템플릿 노드의 직렬화만 WeakMap으로 재사용합니다. 비교용 노드는 생성 후 수정하지 않으며, 화면에는 복제한 노드를 붙입니다. 기존 6,000,000자 미리보기 상한과 전체 갱신으로 돌아가는 조건을 유지하고, 그대로 남은 화면 문단에도 최신 원문 연결을 매번 갱신합니다.
- 카드 바깥 복사 버튼의 배치·라벨은 미리보기의 최상위 표식으로 계산합니다. 순수 출력 HTML의 파싱·메타데이터 제거는 실제 복사 시 수행하고 선택한 묶음만 정리합니다. 접기 상태가 달라져도 버튼 생성 당시의 대상 범위를 유지하며, 화면의 편집 속성이나 미확정 내용을 복사하지 않습니다. 실제 복사 시점의 처리 시간은 입력 갱신 시간과 따로 측정합니다. 복사한 묶음은 버튼 수명 안에서 재사용하며, 한 번 붙인 버튼들의 캐시 길이 합계는 6,000,000자를 넘기지 않습니다. 다음 렌더에서 버튼과 캐시를 함께 폐기합니다.

## 설정 추가하기

1. `index.html`에 컨트롤을 추가합니다. 디자인은 `DEFAULT_STYLE`·`STYLE_SCHEMA`, 작업 문자열은 `WORK_FIELDS`·`WORK_FIELD_DEFAULTS`, 작업 체크값은 `WORK_BOOLEAN_DEFAULTS`에 등록합니다.
2. 출력에 쓸 값은 `createSettingsReader`의 `getSettings()`에서 읽어 렌더러에 전달합니다. 저장 수집은 공통 필드 목록을 사용합니다.
3. 세부 프리셋에 포함한다면 스키마의 `detailPreset`도 확인합니다. 기존 저장에 새 필드가 없을 때의 기본값을 정합니다.
4. 필요한 기능 연결은 `host`로 전달합니다. 다른 기능의 비공개 상태나 바깥 클로저를 직접 참조하지 않습니다.

## 수정 후 확인

1. `index.html`을 직접 열고 PC·좁은 화면의 실행 오류와 배치를 확인합니다.
2. 카드·코멘트·숨긴 카드·접기 제목을 수정하고 저장·새로고침을 확인합니다.
3. 관련 입력창에서 직접 편집·검색·치환·한글 조합·기본 실행 취소·작업 실행 취소를 확인합니다.
4. 보관함과 HTML 저장하기·불러오기에서 원문·디자인·규칙 제외가 유지되는지 확인합니다.
5. 영향받는 출력 HTML·화면을 수정 전과 비교합니다. 병행 양쪽 편집, Shift+Enter, 인용선 간격 등 관련 경계도 확인합니다.
6. JS·CSS를 바꿨다면 `index.html`의 해당 `?v=...` 캐시 값을 갱신합니다. 문서만 바꿨다면 실행 파일의 캐시 값은 유지합니다.
7. 배포 ZIP과 폴더의 파일이 일치하는지 확인합니다. GitHub에는 HTML·CSS·JS 13개와 문서 4개를 같은 구조로 올립니다. 기본 표지 이미지 파일은 포함하지 않습니다.

### 이미지 비율 출력

본문·코멘트에 삽입한 이미지는 입력 @비율과 HTML width:%를 유지합니다. px 실측·변환 경로와 data-mosaic-output-image 표식은 제거했습니다. 각 영역 폭이 비율 기준이며 대표·프로필 이미지에는 기존 별도 설정을 적용합니다. 고대비·코드 보기 갱신 등 다른 검사 완료 수정은 유지합니다.


## 작은따옴표와 아포스트로피

`parser.js`의 `quotedTextRanges()`가 속마음·병행·문단 분류·원문 매핑의 따옴표 범위를 공유합니다. 영문·숫자가 이어지는 단어의 아포스트로피는 접미형 목록으로 제한하지 않으며, 한글·기호로 치환된 이름과 닫힌 이름 서식도 같은 경계로 처리합니다. 열린 속마음 밖의 단어 끝 아포스트로피와 통상적인 앞 생략 표기는 새 인용을 열지 않습니다.

실제 작은따옴표 인용·큰따옴표 대사·중첩 인용·이스케이프·줄 경계는 기존 공통 순회로 처리합니다. 독립된 작은따옴표 단어와 생략 표기가 같은 모양인 경우 문법만으로 의미를 확정할 수 없으며, 명확히 닫힌 단어 인용은 보존합니다. 정규화는 문자 길이를 바꾸지 않고 원문·저장 자료의 아포스트로피를 제거하지 않습니다.

## 원문 병행의 인식 방식

`parallelContentFilter`는 `all`·`original`·`translation`을 저장하는 선택적 디자인 필드이며 기본은 `all`이다. `MosaicState.parallelContentFilter()`는 문단 번역에서만 선택값을 적용하고 누락값·괄호 번역·미적용은 전체 표시로 판정한다. 기존 저장 키·본문·복원 버전은 유지한다. UI는 원문 병행 안에서 배치 다음에 둔 `필터` 행과 기존 segmented 선택 동작을 사용한다. `syncDesignSummaryText()`가 문단 번역에서만 필터 행과 요약을 표시하고, 단일 표시에서는 순서를 비활성화한다. 모드 전환 시 선택값은 보존하며 괄호 번역의 배치·순서·괄호는 필터값으로 비활성화하지 않는다. 값 수집·히스토리·초안·보관함·HTML 복원은 기존 디자인 필드 경로를 사용한다.

문단 번역은 `bodyRenderGroups()`가 짝을 판정한 뒤 선택한 역할의 그룹만 반환하며 원문 줄 번호를 유지한다. 원문 매핑·검색·직접 편집도 같은 그룹과 투영을 사용한다. 단일 표시에는 보조 색·크기와 문단 쌍 간격을 적용하지 않으며, 일반 문단·구조 요소와 입력 원문은 변경하지 않는다. 괄호 번역의 파서와 렌더 경로는 필터를 읽지 않는다. 미리보기·공유용 HTML·개인 소장용 HTML은 같은 필터 결과를 출력하고, 개인 소장용 복원 자료에는 양쪽 입력을 보존한다.

`parallelRecognitionMode`가 인식 방식을 소유합니다. 선택지는 `off`·`bracket`·`paragraph`이며 기본은 `bracket`입니다. UI는 기존 `stepSelectOption()`으로 드롭다운과 좌우 화살표를 연결합니다. `parallelRecognitionKind()`가 같은 값을 출력과 원문 매핑에 제공합니다. 괄호 번역은 `bracket`에서만, 문단 번역은 `paragraph`에서만 적용합니다.

괄호 번역은 `bracketParallelEnabled()`가 대사·나레이션을 함께 허용하며, 기존 공개 함수 `parallelKindEnabled()`도 이 판정을 사용합니다. `outputRuleSettings()`와 UI 설정 읽기는 같은 함수로 출력용 `parallelTranslationSoft`를 계산합니다. 나레이션 후보와 원문 매핑의 일반 문단 최적화도 같은 활성 판정을 따릅니다. 문단 번역도 대사·나레이션을 함께 허용합니다. 기존 `parallelDialogueOn`·`parallelNarrationOn` 필드는 저장 형식 보존을 위해 숨김 컨트롤로 남기며, 두 번역 방식의 적용 범위를 제한하지 않습니다. 개별 제외의 종류·원문 범위와 저장 형식은 유지합니다.

여러 원문 줄에 걸친 괄호 번역의 직접 편집은 `replacePreviewParallelBody()`에서 연결된 표시 투영과 원문 좌표를 사용합니다. 표시 순서가 바뀌어도 화면 줄 번호로 원문 줄을 선택하지 않습니다. 양쪽의 `[BR]`·제외 범위·치환 좌표를 보존하며, 변경안 적용은 기존 공통 경로를 사용합니다. 번역 출력도 `processBodyInline()`으로 줄바꿈 토큰을 처리합니다.

카드의 병행 제외 후보는 `resolveParallelSegment()`가 직전 커서부터 순서대로 찾습니다. 문단 번역에서 괄호 후보를 다시 거르는 분기를 추가하지 않습니다. 구버전 OFF 설정의 변환은 `migrateStyleValues()`에서만 처리하며, 명시된 현재 인식 방식이 있으면 우선합니다.

편집 UI는 방식·배치의 드롭다운 두 행을 인접하게 유지하고, 그 아래에 표시 순서·괄호를 둡니다. 대상 행은 제공하지 않습니다. 기존 공통 UI 갱신 경로가 행·요약·`data-parallel-help` 도움말의 표시 상태를 함께 갱신하며 선택값과 도움말의 접힘 상태를 초기화하지 않습니다. 미적용에서는 추가 행과 도움말을 숨깁니다.

`bodyRenderGroups()`가 출력과 원문 매핑의 짝·역할·표시 순서를 함께 계산합니다. 문단 쌍은 기존 `parallelTranslationOrder`를 사용하고 대사·나레이션 모두에서 판정하며 입력 원문을 변경하지 않습니다. 구조 요소와 문단 종류 변경에서 대기 중인 짝을 해제합니다. 별도 범위 마커나 입력 순서·보조색 설정은 사용하지 않습니다.

`originalLanguage`는 카드에서 처음 판별 가능한 비구조 본문 문단으로 정하며 저장하지 않습니다. 대사·나레이션 종류에 관계없이 같은 기준 언어를 사용합니다. 기준 언어의 문단만 원문 후보로 두고 바로 다음 다른 지원 언어 문단과 묶습니다. 지원 언어는 `ko`·`en`·`ja`이며 별도 언어 선택 UI나 저장 필드를 두지 않습니다. 번역 언어→원문 언어 순서는 묶지 않습니다. 구분선·접기·종류 변경·판별 불가 문단은 대기 중인 짝만 끊으며 기준 언어는 유지합니다. 새 카드에서는 기준 언어를 다시 계산합니다.

`paragraphPairLanguage()`는 화자·정렬·색상 표시와 URL을 제외한 본문을 문자 기준으로 판별합니다. 등록된 인물 이름과 활성 이름 치환 규칙의 전후 문구는 언어 판정에서 제외하되, 이름만 남은 문장은 원래 내용을 봅니다. 공통 `quotedTextRanges()`로 문장 속 인용을 찾아 바깥 문장을 우선하고, 바깥에 글자가 없으면 인용 내용을 봅니다. 한글이 있으면 `ko`, 한글 없이 히라가나·가타카나가 있으면 `ja`, 그 외에 라틴 문자만 있으면 `en`입니다. 한글 우선 판정과 이름·인용 제외는 유지하며, 일문에는 한자·영문 이름이 함께 있어도 허용합니다. 한자만 있는 문단은 언어를 특정하지 않고 판별 불가로 처리합니다. 숫자·문장 부호는 언어로 세지 않습니다. 판별 불가 문단은 앞뒤 짝을 끊습니다. 언어 판정은 두 문장이 실제로 같은 뜻인지 확인하는 번역 검증이 아닙니다. 대사·속마음 구분자는 기존 큰따옴표·작은따옴표를 유지합니다.

유효한 쌍에서 기준 언어의 앞 문단은 `original`, 바로 뒤 반대 언어 문단은 `translation`입니다. `parallelTranslationOrder`는 쌍 안에서 먼저 표시하고 강조할 역할만 선택하며 기준 언어를 바꾸지 않습니다. 출력과 원문 편집은 같은 역할·표시 순서를 공유합니다.

`paragraphPairSettings()`는 보조 나레이션·속마음 문단을 기존처럼 0.5px 줄입니다. 큰따옴표 대사 쌍의 보조문장은 `paragraphDialogue` 문맥을 확인해 `parallelTranslationSize(settings, false)`로 괄호 번역과 같은 대사 크기의 90%를 사용합니다. 크기는 소수점 한 자리로 반올림하며 최소 9px입니다. 글꼴·줄간격 설정·내부 서식과 원문 위치는 유지합니다. `paragraphPairColors()`는 보조 문단에 기존 번역 보조색을 적용합니다.

큰따옴표 대사 쌍은 `paragraphDialogueInfo()`로 화자를 확인합니다. 완결된 큰따옴표 대사가 있는 혼합 문단도 대사 문단으로 분류하며, 앞뒤 서술을 제외하거나 별도 짝으로 소비하지 않습니다. 줄 앞과 인라인 화자 표시를 함께 확인하고, 한 문단 안이나 두 문단 사이에서 서로 다른 화자가 명시되거나 대사와 속마음이 섞이면 짝을 새로 시작합니다. 같은 화자 또는 한쪽만 화자가 있는 쌍은 `paragraphDialogue` 문맥을 공유하며, 원문·번역은 별도 출력 문단과 편집 범위를 유지합니다. 이 문맥은 출력 그룹과 문단 캐시 옵션에만 두고 저장하지 않습니다.

우선 대사는 기존 표현을 사용하고, 보조 대사는 `paragraphDialogueSecondaryHTML()`에서 장식·이름표 없는 일반 굵기의 문단으로 만듭니다. 들여쓰기는 기존 글자 시작점에 맞추며 메신저의 좌우 배치를 유지합니다. 우선 문단 속 대사는 기존 분리·강조 규칙을 유지합니다. 혼합 보조 문단은 그룹의 `paragraphDialogueMixed`를 출력용 `paragraphMixedSecondary`로 전달해 분리하지 않고 서술까지 한 문단으로 표시합니다. 이때 메신저에서도 문장 속 따옴표를 보존하도록 `hideDialogueQuotes:false`를 명시합니다. 원문 투영과 편집 범위도 파서의 기존 `parallelHidesDialogueQuotes()`를 공유하고, 조각·여러 줄 편집은 해당 문단의 출력 설정을 사용합니다. 이 설정은 저장하지 않습니다. `lockOutputTypographyForArca()`가 보조 문단의 색·크기·굵기와 본문 줄간격을 보호하고, 투명 테마의 말풍선 배경 복원에서는 보조 대사를 제외합니다.

`assembleBody()`는 쌍의 첫 문단 마지막 출력 조각에 `paragraphPairInnerGap`을 전달해 아래 간격을 80%로 줄입니다. 표시 순서상 둘째 문단의 마지막 출력 조각 뒤에 비구조 본문 문단이 이어지면, 다음 문단의 짝 여부와 관계없이 `paragraphPairGapAfter`를 적용합니다. `paragraphPairBottomGap()`은 이 자리의 `(기존 간격+16px)×(쌍의 설정 크기/13.5)`를 소수점 한 자리로 반올림합니다. 나레이션 쌍은 `narrSize`, 대사·속마음 쌍은 `dlgSize`를 사용하며 보조문장의 축소 크기는 기준으로 삼지 않습니다. 배율은 `paragraphPairGapScale`로 전달하고 기존 간격 설정과 간격 모드의 계산을 먼저 반영합니다. 카드 끝과 구분선·이미지·소제목·인용·메모·접기 같은 구조 경계에는 추가하지 않습니다. 판정값과 배율은 문단 캐시 키에 포함되며 저장하지 않습니다. 줄간격 설정은 배율에 추가로 곱하지 않습니다.

혼합 보조 문단의 바탕 글자색은 `narrColor`를 사용합니다. `paragraphMixedSecondaryContent()`는 파서가 만든 인라인 HTML의 태그를 보존하고 보이는 글자에서 완결된 큰따옴표 범위를 찾아, 대사 글자에만 기존 화자색을 지정합니다. `paragraphPairColors()`가 바탕과 대사색을 각각 기존 보조색으로 변환합니다. 화자·개별 대사색·줄바꿈과 직접 넣은 강조 서식을 보존하며, 태그 속성의 따옴표는 대사로 세지 않습니다. 크기·굵기·글꼴·들여쓰기와 문단 연결은 기존 보조 대사 경로를 사용합니다.

표시 순서가 원문 순서와 달라도 원문 범위 필터는 정렬된 좌표를 사용합니다. `editorRenderGroups()`는 편집기별 한 결과만 보관하고 원문·설정·제외 내역 변경 시 다시 계산합니다.

