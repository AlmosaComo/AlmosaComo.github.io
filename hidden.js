/* Almosa 百科 · 隐藏词条（只有搜「金汞齐」才会出现）
 * 正文只存密文（明文不在这里）—— 但页面上不要说「密文」二字。
 * 密钥：「信条 Aurum liquidum mortiferum 去空格后大写」= AURUMLIQUIDUMMORTIFERUM
 * 算法：retro-cipher.js 的 AlmosaCipher（逐码位流密码）
 */
window.AlmosaHidden = {
  query: "金汞齐",
  title: "金汞齐",
  repo: "hidden",
  name: "隐藏词条",
  tagline: "金汞齐（Amalgam of Gold）· 唯一一份",
  html: '<p class="hint">这一页的文字谁也读不懂。若你知道它的读法，就在下面试一试。</p>' +
        '<div class="cipher-wrap">' +
        '<span class="cipher" id="hidden-cipher">𣬳򮒇󾺱򊚲퀓􈀚񒪽򯾘󺲘񵷓𻀱󑤅󼘚򴸅򍾟񉙦򾙨󄔙񳊈𰭎񔠮񅛎󠸥򜂳𦝵𹒑񪅵󕲢ଓ򋪼􅒒󇻳򆨣񒸳򯄣񗹱򶦅𚝬򠰫󲂐񴞱񇗵񝷡񔘙񙌳𜇮򆂙򇲺񅸼󜪆󌂝򲈐󖿠򊨸򥜴񤚱󕅣򏒧񟪯񏝥󓸸𫹜󶺥􃅟𦾸򘌾򩋰򁓺𸢆򸍰𬹓􍖬𨠑򣼫𢻇񕳊񿧤󥾨򉃘󋖒󺼝􈢕󨳮󶿏󘷺񲑘󤴟񎨃󴻠󤃱񞡅򼄠񎁜򚼕󰖓򕊺򉵖􆌱񮮢񗌃󹉨򀂤򮼥荥󏌖󌹒𳦐󉮏睙󢁍򸿄񨝥󷴋󺷚񹃁󊮟򎿙𶲣𹋄𔀿򴎓򬶄𼵚𭥢􈻐𩜹𑄸򽕺</span>' +
        '</div>' +
        '<div class="decoder-mini">' +
        '<label class="fld"><span>读法</span><input id="hd-key" type="text" placeholder="读法" autocomplete="off"></label>' +
        '<button class="btn" id="hd-run" type="button">读 一 读</button>' +
        '<button class="btn" id="hd-clear" type="button">清 空</button>' +
        '<div class="dec-out" id="hd-out" hidden></div>' +
        '</div>'
};
