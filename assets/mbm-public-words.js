/* mbm-public-words-2026-11-29
   Public words on catalogue text. Lesson titles and descriptions come from
   the catalogue records, which keep the older internal pathway keys and some
   source labels. This file changes only what a visitor reads: text nodes and
   the title, aria-label and placeholder attributes. Record values, links,
   data attributes, ids and filters keep their stored values, so old links and
   filters keep working.

   Three rule kinds, applied in this order:
   1. phrases: plain internal shorthand replaced with plain English;
   2. names: real names (bodies, places, products) replaced with general
      words. Names are held only as 16-hex keys (FNV-1a, two bases, over the
      lower-case words joined by one space), never as the words themselves;
   3. pathway: the three internal pathway keys shown as the public words.

   The rules block between the markers is read by tools/check_public_words.py,
   which runs the same rules in Python over the catalogue and the public pages
   and fails the build if a school pathway word or a listed name would still
   show. Keep it valid JSON. */
(function(){
  'use strict';
  if(window.MBM_PUBLIC_WORDS)return;
  var RULES=/*MBM-PUBLIC-WORDS-RULES*/{
    "version":1,
    "pathway":{"BUILD":"BASE","GROW":"TRACK","LAUNCH":"SUMMIT"},
    "phrases":[
      ["Classic-chassis lesson from the reviewed 33-pack \\(([^)]*)\\), served beside the existing lesson for the same week; the existing lesson keeps its standing\\.","Alternative lesson ($1), offered beside the main lesson for the same week."],
      ["WellbLeE3 spine \\+ six-slot Version A provision","a weekly wellbeing thread across six lesson slots"],
      ["\\s*[\\u2014-]\\s*WellbLeE3 live\\.","."],
      ["WellbLeE3","wellbeing"],
      ["\\bcurrent chassis\\b","latest layout"],
      ["\\bclassroom chassis\\b","classroom layout"],
      ["\\s*;\\s*[A-Z]{2,4}\\s*\\(unit unconfirmed\\)",""],
      ["\\s*\\(unit unconfirmed\\)",""],
      ["\\bPersonal Effectiveness \\u00b7 (?=P[A-Z]{2} )",""],
      ["\\bJunior/(?=Young D[a-z]ke\\b)",""],
      ["\\b(?:Young )?D[a-z]ke challenge\\b","award challenge"]
    ],
    "names":{
      "3f1c6c7741c98991":"",
      "887c796ab887a2b0":"life skills qualification",
      "f5e848d018c8811e":"life skills",
      "146cb07236d056c0":"",
      "ad3f7973c9cbd5f1":"",
      "993555402738ba4e":"",
      "353d351a0e5860b0":"",
      "cdd425a9d590b053":"",
      "4e1fdd6a5ecbec1c":"arts evidence",
      "bf0485e1d6c769c3":"local",
      "21bd2774e7ba5c8e":"river",
      "b1068d728b581388":"river",
      "001dfb58137966f6":"two towns",
      "7ac2e1022c4575dc":"town",
      "eef79bd0b80a5c56":"town",
      "53ac381fa109abdd":"bridge",
      "cb088b70ad5b884e":"coast",
      "1a41479bcf50f815":"ironworks",
      "956ca9b89d0334ae":"block",
      "35b421b0799d97aa":"unit award",
      "6e4b925d90ada5ab":"personal effectiveness",
      "cef71e6a995c1308":"personal effectiveness courses",
      "f4f2a25b408538f9":"personal effectiveness courses",
      "e946039a8a0706e0":"challenge award",
      "c95d9ee68dde37d8":"challenge award"
    }
  }/*END-MBM-PUBLIC-WORDS-RULES*/;

  var PATH_RE=/(^|[^A-Za-z0-9_\/.=\-])(BUILD|GROW|LAUNCH)(?![A-Za-z0-9_\-])/g;
  var WORD_RE=/[A-Za-z][A-Za-z0-9]*/g;
  var MAX_RUN=3;
  var phrases=RULES.phrases.map(function(p){return [new RegExp(p[0],'g'),p[1]];});

  function fnv(str,basis){
    var h=basis>>>0;
    for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
    return ('0000000'+h.toString(16)).slice(-8);
  }
  function key(words){var s=words.join(' ').toLowerCase();return fnv(s,2166136261)+fnv(s,3735928559);}

  // A replacement starts with a capital only where the name opened the text
  // or followed a separator; mid-sentence it is written in lower case.
  function cap(original,replacement,before){
    if(!replacement)return replacement;
    var c=original.charAt(0),lead=before.replace(/\s+$/,'').slice(-1);
    var opens=!lead||'.:;!?([|\u00b7\u2014\u2013-'.indexOf(lead)>=0;
    return c>='A'&&c<='Z'&&opens?replacement.charAt(0).toUpperCase()+replacement.slice(1):replacement;
  }
  // Names inside paths, file names and keys (next to _ / . = or \) are left alone.
  // A full stop that ends a sentence is not a join.
  var JOIN='_/.=\\';
  function bounded(text,start,end){
    var a=text.charAt(start-1),b=text.charAt(end);
    if(b==='.'&&!/[A-Za-z0-9_]/.test(text.charAt(end+1)))b='';
    return (!a||JOIN.indexOf(a)<0)&&(!b||JOIN.indexOf(b)<0);
  }

  function names(text){
    if(!/[A-Z]/.test(text))return text;
    var tokens=[],m;WORD_RE.lastIndex=0;
    while((m=WORD_RE.exec(text)))tokens.push({w:m[0],s:m.index,e:m.index+m[0].length});
    if(!tokens.length)return text;
    var out='',pos=0,i=0;
    while(i<tokens.length){
      var hit=null;
      for(var n=Math.min(MAX_RUN,tokens.length-i);n>=1&&!hit;n--){
        var ok=true,words=[];
        for(var j=0;j<n;j++){
          words.push(tokens[i+j].w);
          if(j&&text.slice(tokens[i+j-1].e,tokens[i+j].s)!==' '){ok=false;break;}
        }
        if(!ok)continue;
        var k=key(words);
        if(Object.prototype.hasOwnProperty.call(RULES.names,k)&&bounded(text,tokens[i].s,tokens[i+n-1].e))hit={n:n,v:RULES.names[k]};
      }
      if(hit){
        var start=tokens[i].s,end=tokens[i+hit.n-1].e;
        out+=text.slice(pos,start);
        var value=cap(tokens[i].w,hit.v,out);
        if(!value){
          // drop the name and one following space (or one preceding one at the end)
          if(text.charAt(end)===' ')end++;
          else if(out.slice(-1)===' ')out=out.slice(0,-1);
        }
        out+=value;pos=end;i+=hit.n;
      }else i++;
    }
    return out+text.slice(pos);
  }

  function map(text){
    if(text==null)return text;
    var s=String(text);
    if(!/[A-Za-z]/.test(s))return s;
    for(var i=0;i<phrases.length;i++)s=s.replace(phrases[i][0],phrases[i][1]);
    s=names(s);
    s=s.replace(PATH_RE,function(_,lead,word){return lead+RULES.pathway[word];});
    return s;
  }

  var SKIP={SCRIPT:1,STYLE:1,NOSCRIPT:1,TEXTAREA:1,CODE:1,PRE:1,TEMPLATE:1,svg:1};
  var ATTRS=['title','aria-label','placeholder','alt'];
  function kept(el){
    for(var e=el;e&&e.nodeType===1;e=e.parentNode){
      if(SKIP[e.nodeName]||e.isContentEditable||e.hasAttribute('data-keep-words'))return true;
    }
    return false;
  }
  function fixText(node){
    var v=node.nodeValue,m=map(v);
    if(m!==v)node.nodeValue=m;
  }
  function fixAttrs(el){
    for(var i=0;i<ATTRS.length;i++){
      var a=ATTRS[i];
      if(el.hasAttribute(a)){var v=el.getAttribute(a),m=map(v);if(m!==v)el.setAttribute(a,m);}
    }
  }
  function walk(root){
    if(!root)return;
    if(root.nodeType===3){if(!kept(root.parentNode))fixText(root);return;}
    if(root.nodeType!==1&&root.nodeType!==11)return;
    if(root.nodeType===1){if(kept(root))return;fixAttrs(root);}
    var tw=document.createTreeWalker(root,1|4,{acceptNode:function(n){
      if(n.nodeType===1)return SKIP[n.nodeName]||n.hasAttribute('data-keep-words')||n.isContentEditable?2:1;
      return 1;
    }});
    var n;
    while((n=tw.nextNode())){if(n.nodeType===3)fixText(n);else fixAttrs(n);}
  }

  var busy=false;
  function run(){
    busy=true;
    try{
      walk(document.body);
      var t=map(document.title);if(t!==document.title)document.title=t;
    }finally{busy=false;}
  }
  function observe(){
    if(!window.MutationObserver||!document.body)return;
    new MutationObserver(function(list){
      if(busy)return;busy=true;
      try{
        for(var i=0;i<list.length;i++){
          var r=list[i];
          if(r.type==='characterData'){if(!kept(r.target.parentNode))fixText(r.target);}
          else if(r.type==='attributes'){if(!kept(r.target))fixAttrs(r.target);}
          else for(var j=0;j<r.addedNodes.length;j++)walk(r.addedNodes[j]);
        }
      }finally{busy=false;}
    }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  }

  window.MBM_PUBLIC_WORDS=map;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){run();observe();});
  else{run();observe();}
})();
