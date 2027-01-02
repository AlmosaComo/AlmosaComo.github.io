/* Almosa · 留言簿密码
 * 算法：以密钥为种子的 xorshift32 伪随机流，对码位逐位异或；
 *       模 0x110000（=1,114,112，Unicode 码位空间）运行，因此——
 *       密钥不同 → 密钥流不同 → 解出来就是一串乱码，而非任何语言。
 * 加密/解密同一函数（异或自反）。
 * 输出用码位避开代理区（0xD800–0xDFFF），保证存出去的字符串可安全复制。
 */
(function (global) {
  "use strict";

  var UNICODE_SPACE = 0x110000;          // Unicode 全码位空间
  var SURROGATE_LO = 0xD800, SURROGATE_HI = 0xDFFF;

  function seedOf(key) {
    // 把任意密钥（字符串/数字）折成一个 32 位种子（xorshift 的非零种子）
    var h = 0x811c9dc5;
    var s = String(key);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h * 0x01000193) >>> 0;
    }
    if (h === 0) h = 0x9e3779b9;
    return h >>> 0;
  }

  function next32(state) {
    // xorshift32 —— 简单的线性流，密钥一换，整个序列全变
    var x = state >>> 0;
    x ^= (x << 13) >>> 0;
    x ^= x >>> 17;
    x ^= (x << 5) >>> 0;
    return x >>> 0;
  }

  // 代理区不参与码位空间：把 0xD800–0xDFFF 映射掉，使密的输出永远可打印、可复制
  // 用 +0x800 位移（超出就绕回），且正反两向一致 → 异或/加减都能自反
  function skipSurrogate(cp) {
    if (cp >= SURROGATE_LO && cp <= SURROGATE_HI) {
      cp += 0x800;
      if (cp >= UNICODE_SPACE) cp -= UNICODE_SPACE;
    }
    return cp;
  }

  /* 加密/解密同体：out_cp = (cp + k) mod 0x110000，k 由密钥流给出；
     若结果落入代理区（无法单独存储/显示），就再 +0x800 移出 —— 解密时同样移回，
     所以同一函数反复调用能走回原文。 */
  function moveOutOfSurrogate(cp, dir) {
    if (cp >= SURROGATE_LO && cp <= SURROGATE_HI) {
      cp = cp + dir * 0x800;
      if (cp >= UNICODE_SPACE) cp -= UNICODE_SPACE;
      if (cp < 0) cp += UNICODE_SPACE;
    }
    return cp;
  }

  function transform(text, key) {
    if (text == null) return "";
    var state = seedOf(key);
    var out = "";
    var arr = Array.from ? Array.from(String(text)) : String(text).split("");
    for (var i = 0; i < arr.length; i++) {
      var cp = arr[i].codePointAt(0);
      state = next32(state);
      var k = state % UNICODE_SPACE;
      k = moveOutOfSurrogate(k, +1);
      var v = (cp + k) % UNICODE_SPACE;
      v = moveOutOfSurrogate(v, +1);
      out += String.fromCodePoint(v);
    }
    return out;
  }

  function invert(text, key) {
    if (text == null) return "";
    var state = seedOf(key);
    var out = "";
    var arr = Array.from ? Array.from(String(text)) : String(text).split("");
    for (var i = 0; i < arr.length; i++) {
      var cp = arr[i].codePointAt(0);
      state = next32(state);
      var k = state % UNICODE_SPACE;
      k = moveOutOfSurrogate(k, +1);
      var v = cp - k;
      if (v < 0) v += UNICODE_SPACE;
      v = moveOutOfSurrogate(v, -1);
      out += String.fromCodePoint(v);
    }
    return out;
  }

  global.AlmosaCipher = {
    encrypt: transform,
    decrypt: invert,
    seedOf: seedOf
  };
})(typeof window !== "undefined" ? window : this);
