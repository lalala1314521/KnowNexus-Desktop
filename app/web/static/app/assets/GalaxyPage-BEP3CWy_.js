import{i as Ea,r as J,j as D,f as el,L as Gt}from"./vendor-react-DeVp6Xas.js";import{c as wa,aZ as Io,a$ as tl,m as nl,u as Rr,l as rl,b0 as al,an as Ya,D as il,B as zt,X as vn,L as Dr,as as Cr,S as Kt,d as Je,R as Ka,E as Za,g as kr,aC as ol,q as sl,P as Qa,t as Ja,aw as ll,aY as ul,Z as dl,a7 as cl,A as hl,az as ei,e as ti,r as fl}from"./index-DdYz8O9t.js";import"./liquid-optics-v2-CgGoztE3.js";import{T as gl,S as mt}from"./Tooltip-BlByhJVm.js";/* empty css                        */import{L as pl}from"./LiquidGlassDock-D-M4rz7h.js";import"./FrostedPageSpine-BmUDm4VQ.js";import{B as mn}from"./Badge-DO_u2N3K.js";import{D as vl,a as ml,b as bl,e as ni,c as Bn,d as yl}from"./DropdownMenu-CptDR3-4.js";import{G as xl}from"./EmptyIllustrations-76l3UhwJ.js";import{P as _l,a as Tl,b as Sl,E as El}from"./Popover-tdpfmmBz.js";import{C as ri}from"./Select-DFdThsq-.js";import{A as ai}from"./Tabs-gbNU8L9Z.js";import{c as wl}from"./boardOverlayUtils-Du6wOeca.js";import{u as Al}from"./boardStore-D-5u7tWp.js";import{m as On}from"./motion-Df6vlxcp.js";import{S as ii}from"./sliders-horizontal-Cea1J0F8.js";import{L as Rl}from"./list-C39EktI6.js";import{C as Dl}from"./crosshair-D0xqqan5.js";import{M as Cl}from"./maximize-2-BQRGiiUf.js";import{E as kl}from"./external-link-CRiw5Pgt.js";import"./vendor-query-CNiT-lB2.js";import"./index-ftWEHZkB.js";import"./index-CTmB9-aC.js";import"./index-nobM1A4A.js";import"./index-BzObS1Pj.js";const Fo={name:"pause",size:24,node:[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1",key:"kaeet6"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1",key:"1wsw3u"}]]};Fo.node;const oi=wa(Fo);const No={name:"play",size:24,node:[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",key:"10ikf1"}]]};No.node;const si=wa(No);const Go={name:"route",size:24,node:[["path",{d:"M9 5h8.5a1 1 0 010 7h-11a1 1 0 000 7H15",key:"1r1aam"}],["circle",{cx:"18",cy:"19",r:"3",key:"1xt0gg"}],["circle",{cx:"6",cy:"5",r:"3",key:"151irh"}]]};Go.node;const Ll=wa(Go);var Un={exports:{}},li;function Pl(){if(li)return Un.exports;li=1;var r=typeof Reflect=="object"?Reflect:null,n=r&&typeof r.apply=="function"?r.apply:function(x,T,E){return Function.prototype.apply.call(x,T,E)},t;r&&typeof r.ownKeys=="function"?t=r.ownKeys:Object.getOwnPropertySymbols?t=function(x){return Object.getOwnPropertyNames(x).concat(Object.getOwnPropertySymbols(x))}:t=function(x){return Object.getOwnPropertyNames(x)};function e(p){console&&console.warn&&console.warn(p)}var a=Number.isNaN||function(x){return x!==x};function i(){i.init.call(this)}Un.exports=i,Un.exports.once=f,i.EventEmitter=i,i.prototype._events=void 0,i.prototype._eventsCount=0,i.prototype._maxListeners=void 0;var s=10;function o(p){if(typeof p!="function")throw new TypeError('The "listener" argument must be of type Function. Received type '+typeof p)}Object.defineProperty(i,"defaultMaxListeners",{enumerable:!0,get:function(){return s},set:function(p){if(typeof p!="number"||p<0||a(p))throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received '+p+".");s=p}}),i.init=function(){(this._events===void 0||this._events===Object.getPrototypeOf(this)._events)&&(this._events=Object.create(null),this._eventsCount=0),this._maxListeners=this._maxListeners||void 0},i.prototype.setMaxListeners=function(x){if(typeof x!="number"||x<0||a(x))throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received '+x+".");return this._maxListeners=x,this};function l(p){return p._maxListeners===void 0?i.defaultMaxListeners:p._maxListeners}i.prototype.getMaxListeners=function(){return l(this)},i.prototype.emit=function(x){for(var T=[],E=1;E<arguments.length;E++)T.push(arguments[E]);var A=x==="error",C=this._events;if(C!==void 0)A=A&&C.error===void 0;else if(!A)return!1;if(A){var R;if(T.length>0&&(R=T[0]),R instanceof Error)throw R;var z=new Error("Unhandled error."+(R?" ("+R.message+")":""));throw z.context=R,z}var k=C[x];if(k===void 0)return!1;if(typeof k=="function")n(k,this,T);else for(var S=k.length,N=v(k,S),E=0;E<S;++E)n(N[E],this,T);return!0};function u(p,x,T,E){var A,C,R;if(o(T),C=p._events,C===void 0?(C=p._events=Object.create(null),p._eventsCount=0):(C.newListener!==void 0&&(p.emit("newListener",x,T.listener?T.listener:T),C=p._events),R=C[x]),R===void 0)R=C[x]=T,++p._eventsCount;else if(typeof R=="function"?R=C[x]=E?[T,R]:[R,T]:E?R.unshift(T):R.push(T),A=l(p),A>0&&R.length>A&&!R.warned){R.warned=!0;var z=new Error("Possible EventEmitter memory leak detected. "+R.length+" "+String(x)+" listeners added. Use emitter.setMaxListeners() to increase limit");z.name="MaxListenersExceededWarning",z.emitter=p,z.type=x,z.count=R.length,e(z)}return p}i.prototype.addListener=function(x,T){return u(this,x,T,!1)},i.prototype.on=i.prototype.addListener,i.prototype.prependListener=function(x,T){return u(this,x,T,!0)};function d(){if(!this.fired)return this.target.removeListener(this.type,this.wrapFn),this.fired=!0,arguments.length===0?this.listener.call(this.target):this.listener.apply(this.target,arguments)}function c(p,x,T){var E={fired:!1,wrapFn:void 0,target:p,type:x,listener:T},A=d.bind(E);return A.listener=T,E.wrapFn=A,A}i.prototype.once=function(x,T){return o(T),this.on(x,c(this,x,T)),this},i.prototype.prependOnceListener=function(x,T){return o(T),this.prependListener(x,c(this,x,T)),this},i.prototype.removeListener=function(x,T){var E,A,C,R,z;if(o(T),A=this._events,A===void 0)return this;if(E=A[x],E===void 0)return this;if(E===T||E.listener===T)--this._eventsCount===0?this._events=Object.create(null):(delete A[x],A.removeListener&&this.emit("removeListener",x,E.listener||T));else if(typeof E!="function"){for(C=-1,R=E.length-1;R>=0;R--)if(E[R]===T||E[R].listener===T){z=E[R].listener,C=R;break}if(C<0)return this;C===0?E.shift():_(E,C),E.length===1&&(A[x]=E[0]),A.removeListener!==void 0&&this.emit("removeListener",x,z||T)}return this},i.prototype.off=i.prototype.removeListener,i.prototype.removeAllListeners=function(x){var T,E,A;if(E=this._events,E===void 0)return this;if(E.removeListener===void 0)return arguments.length===0?(this._events=Object.create(null),this._eventsCount=0):E[x]!==void 0&&(--this._eventsCount===0?this._events=Object.create(null):delete E[x]),this;if(arguments.length===0){var C=Object.keys(E),R;for(A=0;A<C.length;++A)R=C[A],R!=="removeListener"&&this.removeAllListeners(R);return this.removeAllListeners("removeListener"),this._events=Object.create(null),this._eventsCount=0,this}if(T=E[x],typeof T=="function")this.removeListener(x,T);else if(T!==void 0)for(A=T.length-1;A>=0;A--)this.removeListener(x,T[A]);return this};function h(p,x,T){var E=p._events;if(E===void 0)return[];var A=E[x];return A===void 0?[]:typeof A=="function"?T?[A.listener||A]:[A]:T?b(A):v(A,A.length)}i.prototype.listeners=function(x){return h(this,x,!0)},i.prototype.rawListeners=function(x){return h(this,x,!1)},i.listenerCount=function(p,x){return typeof p.listenerCount=="function"?p.listenerCount(x):g.call(p,x)},i.prototype.listenerCount=g;function g(p){var x=this._events;if(x!==void 0){var T=x[p];if(typeof T=="function")return 1;if(T!==void 0)return T.length}return 0}i.prototype.eventNames=function(){return this._eventsCount>0?t(this._events):[]};function v(p,x){for(var T=new Array(x),E=0;E<x;++E)T[E]=p[E];return T}function _(p,x){for(;x+1<p.length;x++)p[x]=p[x+1];p.pop()}function b(p){for(var x=new Array(p.length),T=0;T<x.length;++T)x[T]=p[T].listener||p[T];return x}function f(p,x){return new Promise(function(T,E){function A(R){p.removeListener(x,C),E(R)}function C(){typeof p.removeListener=="function"&&p.removeListener("error",A),T([].slice.call(arguments))}m(p,x,C,{once:!0}),x!=="error"&&y(p,A,{once:!0})})}function y(p,x,T){typeof p.on=="function"&&m(p,"error",x,T)}function m(p,x,T,E){if(typeof p.on=="function")E.once?p.once(x,T):p.on(x,T);else if(typeof p.addEventListener=="function")p.addEventListener(x,function A(C){E.once&&p.removeEventListener(x,A),T(C)});else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type '+typeof p)}return Un.exports}var Aa=Pl();function Il(){const r=arguments[0];for(let n=1,t=arguments.length;n<t;n++)if(arguments[n])for(const e in arguments[n])r[e]=arguments[n][e];return r}let Ve=Il;typeof Object.assign=="function"&&(Ve=Object.assign);function dt(r,n,t,e){const a=r._nodes.get(n);let i=null;return a&&(e==="mixed"?i=a.out&&a.out[t]||a.undirected&&a.undirected[t]:e==="directed"?i=a.out&&a.out[t]:i=a.undirected&&a.undirected[t]),i}function et(r){return typeof r=="object"&&r!==null}function zo(r){let n;for(n in r)return!1;return!0}function lt(r,n,t){Object.defineProperty(r,n,{enumerable:!1,configurable:!1,writable:!0,value:t})}function ht(r,n,t){const e={enumerable:!0,configurable:!0};typeof t=="function"?e.get=t:(e.value=t,e.writable=!1),Object.defineProperty(r,n,e)}function ui(r){return!(!et(r)||r.attributes&&!Array.isArray(r.attributes))}function Fl(){let r=Math.floor(Math.random()*256)&255;return()=>r++}function Et(){const r=arguments;let n=null,t=-1;return{[Symbol.iterator](){return this},next(){let e=null;do{if(n===null){if(t++,t>=r.length)return{done:!0};n=r[t][Symbol.iterator]()}if(e=n.next(),e.done){n=null;continue}break}while(!0);return e}}}function dn(){return{[Symbol.iterator](){return this},next(){return{done:!0}}}}class Ra extends Error{constructor(n){super(),this.name="GraphError",this.message=n}}class Q extends Ra{constructor(n){super(n),this.name="InvalidArgumentsGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,Q.prototype.constructor)}}class Y extends Ra{constructor(n){super(n),this.name="NotFoundGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,Y.prototype.constructor)}}class ie extends Ra{constructor(n){super(n),this.name="UsageGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,ie.prototype.constructor)}}function Mo(r,n){this.key=r,this.attributes=n,this.clear()}Mo.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.undirectedDegree=0,this.undirectedLoops=0,this.directedLoops=0,this.in={},this.out={},this.undirected={}};function Wo(r,n){this.key=r,this.attributes=n,this.clear()}Wo.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.directedLoops=0,this.in={},this.out={}};function Bo(r,n){this.key=r,this.attributes=n,this.clear()}Bo.prototype.clear=function(){this.undirectedDegree=0,this.undirectedLoops=0,this.undirected={}};function cn(r,n,t,e,a){this.key=n,this.attributes=a,this.undirected=r,this.source=t,this.target=e}cn.prototype.attach=function(){let r="out",n="in";this.undirected&&(r=n="undirected");const t=this.source.key,e=this.target.key;this.source[r][e]=this,!(this.undirected&&t===e)&&(this.target[n][t]=this)};cn.prototype.attachMulti=function(){let r="out",n="in";const t=this.source.key,e=this.target.key;this.undirected&&(r=n="undirected");const a=this.source[r],i=a[e];if(typeof i>"u"){a[e]=this,this.undirected&&t===e||(this.target[n][t]=this);return}i.previous=this,this.next=i,a[e]=this,this.target[n][t]=this};cn.prototype.detach=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),delete this.source[t][n],delete this.target[e][r]};cn.prototype.detachMulti=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),this.previous===void 0?this.next===void 0?(delete this.source[t][n],delete this.target[e][r]):(this.next.previous=void 0,this.source[t][n]=this.next,this.target[e][r]=this.next):(this.previous.next=this.next,this.next!==void 0&&(this.next.previous=this.previous))};const Oo=0,Uo=1,Nl=2,jo=3;function wt(r,n,t,e,a,i,s){let o,l,u,d;if(e=""+e,t===Oo){if(o=r._nodes.get(e),!o)throw new Y(`Graph.${n}: could not find the "${e}" node in the graph.`);u=a,d=i}else if(t===jo){if(a=""+a,l=r._edges.get(a),!l)throw new Y(`Graph.${n}: could not find the "${a}" edge in the graph.`);const c=l.source.key,h=l.target.key;if(e===c)o=l.target;else if(e===h)o=l.source;else throw new Y(`Graph.${n}: the "${e}" node is not attached to the "${a}" edge (${c}, ${h}).`);u=i,d=s}else{if(l=r._edges.get(e),!l)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`);t===Uo?o=l.source:o=l.target,u=a,d=i}return[o,u,d]}function Gl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=wt(this,n,t,e,a,i);return s.attributes[o]}}function zl(r,n,t){r.prototype[n]=function(e,a){const[i]=wt(this,n,t,e,a);return i.attributes}}function Ml(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=wt(this,n,t,e,a,i);return s.attributes.hasOwnProperty(o)}}function Wl(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=wt(this,n,t,e,a,i,s);return o.attributes[l]=u,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function Bl(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=wt(this,n,t,e,a,i,s);if(typeof u!="function")throw new Q(`Graph.${n}: updater should be a function.`);const d=o.attributes,c=u(d[l]);return d[l]=c,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function Ol(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=wt(this,n,t,e,a,i);return delete s.attributes[o],this.emit("nodeAttributesUpdated",{key:s.key,type:"remove",attributes:s.attributes,name:o}),this}}function Ul(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=wt(this,n,t,e,a,i);if(!et(o))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return s.attributes=o,this.emit("nodeAttributesUpdated",{key:s.key,type:"replace",attributes:s.attributes}),this}}function jl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=wt(this,n,t,e,a,i);if(!et(o))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return Ve(s.attributes,o),this.emit("nodeAttributesUpdated",{key:s.key,type:"merge",attributes:s.attributes,data:o}),this}}function Hl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=wt(this,n,t,e,a,i);if(typeof o!="function")throw new Q(`Graph.${n}: provided updater is not a function.`);return s.attributes=o(s.attributes),this.emit("nodeAttributesUpdated",{key:s.key,type:"update",attributes:s.attributes}),this}}const $l=[{name:r=>`get${r}Attribute`,attacher:Gl},{name:r=>`get${r}Attributes`,attacher:zl},{name:r=>`has${r}Attribute`,attacher:Ml},{name:r=>`set${r}Attribute`,attacher:Wl},{name:r=>`update${r}Attribute`,attacher:Bl},{name:r=>`remove${r}Attribute`,attacher:Ol},{name:r=>`replace${r}Attributes`,attacher:Ul},{name:r=>`merge${r}Attributes`,attacher:jl},{name:r=>`update${r}Attributes`,attacher:Hl}];function Vl(r){$l.forEach(function({name:n,attacher:t}){t(r,n("Node"),Oo),t(r,n("Source"),Uo),t(r,n("Target"),Nl),t(r,n("Opposite"),jo)})}function ql(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ie(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ie(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=dt(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ie(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes[a]}}function Xl(r,n,t){r.prototype[n]=function(e){let a;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ie(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>1){if(this.multi)throw new ie(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const i=""+e,s=""+arguments[1];if(a=dt(this,i,s,t),!a)throw new Y(`Graph.${n}: could not find an edge for the given path ("${i}" - "${s}").`)}else{if(t!=="mixed")throw new ie(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,a=this._edges.get(e),!a)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return a.attributes}}function Yl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ie(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ie(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=dt(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ie(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes.hasOwnProperty(a)}}function Kl(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ie(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new ie(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=dt(this,o,l,t),!s)throw new Y(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new ie(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return s.attributes[a]=i,this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function Zl(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ie(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new ie(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=dt(this,o,l,t),!s)throw new Y(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new ie(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof i!="function")throw new Q(`Graph.${n}: updater should be a function.`);return s.attributes[a]=i(s.attributes[a]),this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function Ql(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ie(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ie(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=dt(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ie(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return delete i.attributes[a],this.emit("edgeAttributesUpdated",{key:i.key,type:"remove",attributes:i.attributes,name:a}),this}}function Jl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ie(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ie(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=dt(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ie(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!et(a))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return i.attributes=a,this.emit("edgeAttributesUpdated",{key:i.key,type:"replace",attributes:i.attributes}),this}}function eu(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ie(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ie(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=dt(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ie(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!et(a))throw new Q(`Graph.${n}: provided attributes are not a plain object.`);return Ve(i.attributes,a),this.emit("edgeAttributesUpdated",{key:i.key,type:"merge",attributes:i.attributes,data:a}),this}}function tu(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new ie(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new ie(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=dt(this,s,o,t),!i)throw new Y(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new ie(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new Y(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof a!="function")throw new Q(`Graph.${n}: provided updater is not a function.`);return i.attributes=a(i.attributes),this.emit("edgeAttributesUpdated",{key:i.key,type:"update",attributes:i.attributes}),this}}const nu=[{name:r=>`get${r}Attribute`,attacher:ql},{name:r=>`get${r}Attributes`,attacher:Xl},{name:r=>`has${r}Attribute`,attacher:Yl},{name:r=>`set${r}Attribute`,attacher:Kl},{name:r=>`update${r}Attribute`,attacher:Zl},{name:r=>`remove${r}Attribute`,attacher:Ql},{name:r=>`replace${r}Attributes`,attacher:Jl},{name:r=>`merge${r}Attributes`,attacher:eu},{name:r=>`update${r}Attributes`,attacher:tu}];function ru(r){nu.forEach(function({name:n,attacher:t}){t(r,n("Edge"),"mixed"),t(r,n("DirectedEdge"),"directed"),t(r,n("UndirectedEdge"),"undirected")})}const au=[{name:"edges",type:"mixed"},{name:"inEdges",type:"directed",direction:"in"},{name:"outEdges",type:"directed",direction:"out"},{name:"inboundEdges",type:"mixed",direction:"in"},{name:"outboundEdges",type:"mixed",direction:"out"},{name:"directedEdges",type:"directed"},{name:"undirectedEdges",type:"undirected"}];function iu(r,n,t,e){let a=!1;for(const i in n){if(i===e)continue;const s=n[i];if(a=t(s.key,s.attributes,s.source.key,s.target.key,s.source.attributes,s.target.attributes,s.undirected),r&&a)return s.key}}function ou(r,n,t,e){let a,i,s,o=!1;for(const l in n)if(l!==e){a=n[l];do{if(i=a.source,s=a.target,o=t(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected),r&&o)return a.key;a=a.next}while(a!==void 0)}}function Lr(r,n){const t=Object.keys(r),e=t.length;let a,i=0;return{[Symbol.iterator](){return this},next(){do if(a)a=a.next;else{if(i>=e)return{done:!0};const s=t[i++];if(s===n){a=void 0;continue}a=r[s]}while(!a);return{done:!1,value:{edge:a.key,attributes:a.attributes,source:a.source.key,target:a.target.key,sourceAttributes:a.source.attributes,targetAttributes:a.target.attributes,undirected:a.undirected}}}}}function su(r,n,t,e){const a=n[t];if(!a)return;const i=a.source,s=a.target;if(e(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected)&&r)return a.key}function lu(r,n,t,e){let a=n[t];if(!a)return;let i=!1;do{if(i=e(a.key,a.attributes,a.source.key,a.target.key,a.source.attributes,a.target.attributes,a.undirected),r&&i)return a.key;a=a.next}while(a!==void 0)}function Pr(r,n){let t=r[n];if(t.next!==void 0)return{[Symbol.iterator](){return this},next(){if(!t)return{done:!0};const a={edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected};return t=t.next,{done:!1,value:a}}};let e=!1;return{[Symbol.iterator](){return this},next(){return e===!0?{done:!0}:(e=!0,{done:!1,value:{edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected}})}}}function uu(r,n){if(r.size===0)return[];if(n==="mixed"||n===r.type)return Array.from(r._edges.keys());const t=n==="undirected"?r.undirectedSize:r.directedSize,e=new Array(t),a=n==="undirected",i=r._edges.values();let s=0,o,l;for(;o=i.next(),o.done!==!0;)l=o.value,l.undirected===a&&(e[s++]=l.key);return e}function Ho(r,n,t,e){if(n.size===0)return;const a=t!=="mixed"&&t!==n.type,i=t==="undirected";let s,o,l=!1;const u=n._edges.values();for(;s=u.next(),s.done!==!0;){if(o=s.value,a&&o.undirected!==i)continue;const{key:d,attributes:c,source:h,target:g}=o;if(l=e(d,c,h.key,g.key,h.attributes,g.attributes,o.undirected),r&&l)return d}}function du(r,n){if(r.size===0)return dn();const t=n!=="mixed"&&n!==r.type,e=n==="undirected",a=r._edges.values();return{[Symbol.iterator](){return this},next(){let i,s;for(;;){if(i=a.next(),i.done)return i;if(s=i.value,!(t&&s.undirected!==e))break}return{value:{edge:s.key,attributes:s.attributes,source:s.source.key,target:s.target.key,sourceAttributes:s.source.attributes,targetAttributes:s.target.attributes,undirected:s.undirected},done:!1}}}}function Da(r,n,t,e,a,i){const s=n?ou:iu;let o;if(t!=="undirected"&&(e!=="out"&&(o=s(r,a.in,i),r&&o)||e!=="in"&&(o=s(r,a.out,i,e?void 0:a.key),r&&o))||t!=="directed"&&(o=s(r,a.undirected,i),r&&o))return o}function cu(r,n,t,e){const a=[];return Da(!1,r,n,t,e,function(i){a.push(i)}),a}function hu(r,n,t){let e=dn();return r!=="undirected"&&(n!=="out"&&typeof t.in<"u"&&(e=Et(e,Lr(t.in))),n!=="in"&&typeof t.out<"u"&&(e=Et(e,Lr(t.out,n?void 0:t.key)))),r!=="directed"&&typeof t.undirected<"u"&&(e=Et(e,Lr(t.undirected))),e}function Ca(r,n,t,e,a,i,s){const o=t?lu:su;let l;if(n!=="undirected"&&(typeof a.in<"u"&&e!=="out"&&(l=o(r,a.in,i,s),r&&l)||typeof a.out<"u"&&e!=="in"&&(e||a.key!==i)&&(l=o(r,a.out,i,s),r&&l))||n!=="directed"&&typeof a.undirected<"u"&&(l=o(r,a.undirected,i,s),r&&l))return l}function fu(r,n,t,e,a){const i=[];return Ca(!1,r,n,t,e,a,function(s){i.push(s)}),i}function gu(r,n,t,e){let a=dn();return r!=="undirected"&&(typeof t.in<"u"&&n!=="out"&&e in t.in&&(a=Et(a,Pr(t.in,e))),typeof t.out<"u"&&n!=="in"&&e in t.out&&(n||t.key!==e)&&(a=Et(a,Pr(t.out,e)))),r!=="directed"&&typeof t.undirected<"u"&&e in t.undirected&&(a=Et(a,Pr(t.undirected,e))),a}function pu(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i,s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];if(!arguments.length)return uu(this,e);if(arguments.length===1){i=""+i;const o=this._nodes.get(i);if(typeof o>"u")throw new Y(`Graph.${t}: could not find the "${i}" node in the graph.`);return cu(this.multi,e==="mixed"?this.type:e,a,o)}if(arguments.length===2){i=""+i,s=""+s;const o=this._nodes.get(i);if(!o)throw new Y(`Graph.${t}:  could not find the "${i}" source node in the graph.`);if(!this._nodes.has(s))throw new Y(`Graph.${t}:  could not find the "${s}" target node in the graph.`);return fu(e,this.multi,a,o,s)}throw new Q(`Graph.${t}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function vu(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d,c){if(!(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)){if(arguments.length===1)return c=u,Ho(!1,this,e,c);if(arguments.length===2){u=""+u,c=d;const h=this._nodes.get(u);if(typeof h>"u")throw new Y(`Graph.${i}: could not find the "${u}" node in the graph.`);return Da(!1,this.multi,e==="mixed"?this.type:e,a,h,c)}if(arguments.length===3){u=""+u,d=""+d;const h=this._nodes.get(u);if(!h)throw new Y(`Graph.${i}:  could not find the "${u}" source node in the graph.`);if(!this._nodes.has(d))throw new Y(`Graph.${i}:  could not find the "${d}" target node in the graph.`);return Ca(!1,e,this.multi,a,h,d,c)}throw new Q(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)}};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop();let c;if(u.length===0){let h=0;e!=="directed"&&(h+=this.undirectedSize),e!=="undirected"&&(h+=this.directedSize),c=new Array(h);let g=0;u.push((v,_,b,f,y,m,p)=>{c[g++]=d(v,_,b,f,y,m,p)})}else c=[],u.push((h,g,v,_,b,f,y)=>{c.push(d(h,g,v,_,b,f,y))});return this[i].apply(this,u),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop(),c=[];return u.push((h,g,v,_,b,f,y)=>{d(h,g,v,_,b,f,y)&&c.push(h)}),this[i].apply(this,u),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(){let u=Array.prototype.slice.call(arguments);if(u.length<2||u.length>4)throw new Q(`Graph.${l}: invalid number of arguments (expecting 2, 3 or 4 and got ${u.length}).`);if(typeof u[u.length-1]=="function"&&typeof u[u.length-2]!="function")throw new Q(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let d,c;u.length===2?(d=u[0],c=u[1],u=[]):u.length===3?(d=u[1],c=u[2],u=[u[0]]):u.length===4&&(d=u[2],c=u[3],u=[u[0],u[1]]);let h=c;return u.push((g,v,_,b,f,y,m)=>{h=d(h,g,v,_,b,f,y,m)}),this[i].apply(this,u),h}}function mu(r,n){const{name:t,type:e,direction:a}=n,i="find"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(l,u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return!1;if(arguments.length===1)return d=l,Ho(!0,this,e,d);if(arguments.length===2){l=""+l,d=u;const c=this._nodes.get(l);if(typeof c>"u")throw new Y(`Graph.${i}: could not find the "${l}" node in the graph.`);return Da(!0,this.multi,e==="mixed"?this.type:e,a,c,d)}if(arguments.length===3){l=""+l,u=""+u;const c=this._nodes.get(l);if(!c)throw new Y(`Graph.${i}:  could not find the "${l}" source node in the graph.`);if(!this._nodes.has(u))throw new Y(`Graph.${i}:  could not find the "${u}" target node in the graph.`);return Ca(!0,e,this.multi,a,c,u,d)}throw new Q(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)};const s="some"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[s]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,g,v,_,b,f)=>u(c,h,g,v,_,b,f)),!!this[i].apply(this,l)};const o="every"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[o]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,g,v,_,b,f)=>!u(c,h,g,v,_,b,f)),!this[i].apply(this,l)}}function bu(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s,o){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return dn();if(!arguments.length)return du(this,e);if(arguments.length===1){s=""+s;const l=this._nodes.get(s);if(!l)throw new Y(`Graph.${i}: could not find the "${s}" node in the graph.`);return hu(e,a,l)}if(arguments.length===2){s=""+s,o=""+o;const l=this._nodes.get(s);if(!l)throw new Y(`Graph.${i}:  could not find the "${s}" source node in the graph.`);if(!this._nodes.has(o))throw new Y(`Graph.${i}:  could not find the "${o}" target node in the graph.`);return gu(e,a,l,o)}throw new Q(`Graph.${i}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function yu(r){au.forEach(n=>{pu(r,n),vu(r,n),mu(r,n),bu(r,n)})}const xu=[{name:"neighbors",type:"mixed"},{name:"inNeighbors",type:"directed",direction:"in"},{name:"outNeighbors",type:"directed",direction:"out"},{name:"inboundNeighbors",type:"mixed",direction:"in"},{name:"outboundNeighbors",type:"mixed",direction:"out"},{name:"directedNeighbors",type:"directed"},{name:"undirectedNeighbors",type:"undirected"}];function gr(){this.A=null,this.B=null}gr.prototype.wrap=function(r){this.A===null?this.A=r:this.B===null&&(this.B=r)};gr.prototype.has=function(r){return this.A!==null&&r in this.A||this.B!==null&&r in this.B};function bn(r,n,t,e,a){for(const i in e){const s=e[i],o=s.source,l=s.target,u=o===t?l:o;if(n&&n.has(u.key))continue;const d=a(u.key,u.attributes);if(r&&d)return u.key}}function ka(r,n,t,e,a){if(n!=="mixed"){if(n==="undirected")return bn(r,null,e,e.undirected,a);if(typeof t=="string")return bn(r,null,e,e[t],a)}const i=new gr;let s;if(n!=="undirected"){if(t!=="out"){if(s=bn(r,null,e,e.in,a),r&&s)return s;i.wrap(e.in)}if(t!=="in"){if(s=bn(r,i,e,e.out,a),r&&s)return s;i.wrap(e.out)}}if(n!=="directed"&&(s=bn(r,i,e,e.undirected,a),r&&s))return s}function _u(r,n,t){if(r!=="mixed"){if(r==="undirected")return Object.keys(t.undirected);if(typeof n=="string")return Object.keys(t[n])}const e=[];return ka(!1,r,n,t,function(a){e.push(a)}),e}function yn(r,n,t){const e=Object.keys(t),a=e.length;let i=0;return{[Symbol.iterator](){return this},next(){let s=null;do{if(i>=a)return r&&r.wrap(t),{done:!0};const o=t[e[i++]],l=o.source,u=o.target;if(s=l===n?u:l,r&&r.has(s.key)){s=null;continue}}while(s===null);return{done:!1,value:{neighbor:s.key,attributes:s.attributes}}}}}function Tu(r,n,t){if(r!=="mixed"){if(r==="undirected")return yn(null,t,t.undirected);if(typeof n=="string")return yn(null,t,t[n])}let e=dn();const a=new gr;return r!=="undirected"&&(n!=="out"&&(e=Et(e,yn(a,t,t.in))),n!=="in"&&(e=Et(e,yn(a,t,t.out)))),r!=="directed"&&(e=Et(e,yn(a,t,t.undirected))),e}function Su(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];i=""+i;const s=this._nodes.get(i);if(typeof s>"u")throw new Y(`Graph.${t}: could not find the "${i}" node in the graph.`);return _u(e==="mixed"?this.type:e,a,s)}}function Eu(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new Y(`Graph.${i}: could not find the "${u}" node in the graph.`);ka(!1,e==="mixed"?this.type:e,a,c,d)};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(u,d){const c=[];return this[i](u,(h,g)=>{c.push(d(h,g))}),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(u,d){const c=[];return this[i](u,(h,g)=>{d(h,g)&&c.push(h)}),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(u,d,c){if(arguments.length<3)throw new Q(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let h=c;return this[i](u,(g,v)=>{h=d(h,g,v)}),h}}function wu(r,n){const{name:t,type:e,direction:a}=n,i=t[0].toUpperCase()+t.slice(1,-1),s="find"+i;r.prototype[s]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new Y(`Graph.${s}: could not find the "${u}" node in the graph.`);return ka(!0,e==="mixed"?this.type:e,a,c,d)};const o="some"+i;r.prototype[o]=function(u,d){return!!this[s](u,d)};const l="every"+i;r.prototype[l]=function(u,d){return!this[s](u,(h,g)=>!d(h,g))}}function Au(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return dn();s=""+s;const o=this._nodes.get(s);if(typeof o>"u")throw new Y(`Graph.${i}: could not find the "${s}" node in the graph.`);return Tu(e==="mixed"?this.type:e,a,o)}}function Ru(r){xu.forEach(n=>{Su(r,n),Eu(r,n),wu(r,n),Au(r,n)})}function jn(r,n,t,e,a){const i=e._nodes.values(),s=e.type;let o,l,u,d,c,h;for(;o=i.next(),o.done!==!0;){let g=!1;if(l=o.value,s!=="undirected"){d=l.out;for(u in d){c=d[u];do h=c.target,g=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}if(s!=="directed"){d=l.undirected;for(u in d)if(!(n&&l.key>u)){c=d[u];do h=c.target,h.key!==u&&(h=c.source),g=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}t&&!g&&a(l.key,null,l.attributes,null,null,null,null)}}function Du(r,n){const t={key:r};return zo(n.attributes)||(t.attributes=Ve({},n.attributes)),t}function Cu(r,n,t){const e={key:n,source:t.source.key,target:t.target.key};return zo(t.attributes)||(e.attributes=Ve({},t.attributes)),r==="mixed"&&t.undirected&&(e.undirected=!0),e}function ku(r){if(!et(r))throw new Q('Graph.import: invalid serialized node. A serialized node should be a plain object with at least a "key" property.');if(!("key"in r))throw new Q("Graph.import: serialized node is missing its key.");if("attributes"in r&&(!et(r.attributes)||r.attributes===null))throw new Q("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.")}function Lu(r){if(!et(r))throw new Q('Graph.import: invalid serialized edge. A serialized edge should be a plain object with at least a "source" & "target" property.');if(!("source"in r))throw new Q("Graph.import: serialized edge is missing its source.");if(!("target"in r))throw new Q("Graph.import: serialized edge is missing its target.");if("attributes"in r&&(!et(r.attributes)||r.attributes===null))throw new Q("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.");if("undirected"in r&&typeof r.undirected!="boolean")throw new Q("Graph.import: invalid undirectedness information. Undirected should be boolean or omitted.")}const Pu=Fl(),Iu=new Set(["directed","undirected","mixed"]),di=new Set(["domain","_events","_eventsCount","_maxListeners"]),Fu=[{name:r=>`${r}Edge`,generateKey:!0},{name:r=>`${r}DirectedEdge`,generateKey:!0,type:"directed"},{name:r=>`${r}UndirectedEdge`,generateKey:!0,type:"undirected"},{name:r=>`${r}EdgeWithKey`},{name:r=>`${r}DirectedEdgeWithKey`,type:"directed"},{name:r=>`${r}UndirectedEdgeWithKey`,type:"undirected"}],Nu={allowSelfLoops:!0,multi:!1,type:"mixed"};function Gu(r,n,t){if(t&&!et(t))throw new Q(`Graph.addNode: invalid attributes. Expecting an object but got "${t}"`);if(n=""+n,t=t||{},r._nodes.has(n))throw new ie(`Graph.addNode: the "${n}" node already exist in the graph.`);const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function ci(r,n,t){const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function $o(r,n,t,e,a,i,s,o){if(!e&&r.type==="undirected")throw new ie(`Graph.${n}: you cannot add a directed edge to an undirected graph. Use the #.addEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new ie(`Graph.${n}: you cannot add an undirected edge to a directed graph. Use the #.addEdge or #.addDirectedEdge instead.`);if(o&&!et(o))throw new Q(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`);if(i=""+i,s=""+s,o=o||{},!r.allowSelfLoops&&i===s)throw new ie(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);const l=r._nodes.get(i),u=r._nodes.get(s);if(!l)throw new Y(`Graph.${n}: source node "${i}" not found.`);if(!u)throw new Y(`Graph.${n}: target node "${s}" not found.`);const d={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new ie(`Graph.${n}: the "${a}" edge already exists in the graph.`);if(!r.multi&&(e?typeof l.undirected[s]<"u":typeof l.out[s]<"u"))throw new ie(`Graph.${n}: an edge linking "${i}" to "${s}" already exists. If you really want to add multiple edges linking those nodes, you should create a multi graph by using the 'multi' option.`);const c=new cn(e,a,l,u,o);r._edges.set(a,c);const h=i===s;return e?(l.undirectedDegree++,u.undirectedDegree++,h&&(l.undirectedLoops++,r._undirectedSelfLoopCount++)):(l.outDegree++,u.inDegree++,h&&(l.directedLoops++,r._directedSelfLoopCount++)),r.multi?c.attachMulti():c.attach(),e?r._undirectedSize++:r._directedSize++,d.key=a,r.emit("edgeAdded",d),a}function zu(r,n,t,e,a,i,s,o,l){if(!e&&r.type==="undirected")throw new ie(`Graph.${n}: you cannot merge/update a directed edge to an undirected graph. Use the #.mergeEdge/#.updateEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new ie(`Graph.${n}: you cannot merge/update an undirected edge to a directed graph. Use the #.mergeEdge/#.updateEdge or #.addDirectedEdge instead.`);if(o){if(l){if(typeof o!="function")throw new Q(`Graph.${n}: invalid updater function. Expecting a function but got "${o}"`)}else if(!et(o))throw new Q(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`)}i=""+i,s=""+s;let u;if(l&&(u=o,o=void 0),!r.allowSelfLoops&&i===s)throw new ie(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);let d=r._nodes.get(i),c=r._nodes.get(s),h,g;if(!t&&(h=r._edges.get(a),h)){if((h.source.key!==i||h.target.key!==s)&&(!e||h.source.key!==s||h.target.key!==i))throw new ie(`Graph.${n}: inconsistency detected when attempting to merge the "${a}" edge with "${i}" source & "${s}" target vs. ("${h.source.key}", "${h.target.key}").`);g=h}if(!g&&!r.multi&&d&&(g=e?d.undirected[s]:d.out[s]),g){const y=[g.key,!1,!1,!1];if(l?!u:!o)return y;if(l){const m=g.attributes;g.attributes=u(m),r.emit("edgeAttributesUpdated",{type:"replace",key:g.key,attributes:g.attributes})}else Ve(g.attributes,o),r.emit("edgeAttributesUpdated",{type:"merge",key:g.key,attributes:g.attributes,data:o});return y}o=o||{},l&&u&&(o=u(o));const v={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new ie(`Graph.${n}: the "${a}" edge already exists in the graph.`);let _=!1,b=!1;d||(d=ci(r,i,{}),_=!0,i===s&&(c=d,b=!0)),c||(c=ci(r,s,{}),b=!0),h=new cn(e,a,d,c,o),r._edges.set(a,h);const f=i===s;return e?(d.undirectedDegree++,c.undirectedDegree++,f&&(d.undirectedLoops++,r._undirectedSelfLoopCount++)):(d.outDegree++,c.inDegree++,f&&(d.directedLoops++,r._directedSelfLoopCount++)),r.multi?h.attachMulti():h.attach(),e?r._undirectedSize++:r._directedSize++,v.key=a,r.emit("edgeAdded",v),[a,!0,_,b]}function Zt(r,n){r._edges.delete(n.key);const{source:t,target:e,attributes:a}=n,i=n.undirected,s=t===e;i?(t.undirectedDegree--,e.undirectedDegree--,s&&(t.undirectedLoops--,r._undirectedSelfLoopCount--)):(t.outDegree--,e.inDegree--,s&&(t.directedLoops--,r._directedSelfLoopCount--)),r.multi?n.detachMulti():n.detach(),i?r._undirectedSize--:r._directedSize--,r.emit("edgeDropped",{key:n.key,attributes:a,source:t.key,target:e.key,undirected:i})}class Pe extends Aa.EventEmitter{constructor(n){if(super(),n=Ve({},Nu,n),typeof n.multi!="boolean")throw new Q(`Graph.constructor: invalid 'multi' option. Expecting a boolean but got "${n.multi}".`);if(!Iu.has(n.type))throw new Q(`Graph.constructor: invalid 'type' option. Should be one of "mixed", "directed" or "undirected" but got "${n.type}".`);if(typeof n.allowSelfLoops!="boolean")throw new Q(`Graph.constructor: invalid 'allowSelfLoops' option. Expecting a boolean but got "${n.allowSelfLoops}".`);const t=n.type==="mixed"?Mo:n.type==="directed"?Wo:Bo;lt(this,"NodeDataClass",t);const e="geid_"+Pu()+"_";let a=0;const i=()=>{let s;do s=e+a++;while(this._edges.has(s));return s};lt(this,"_attributes",{}),lt(this,"_nodes",new Map),lt(this,"_edges",new Map),lt(this,"_directedSize",0),lt(this,"_undirectedSize",0),lt(this,"_directedSelfLoopCount",0),lt(this,"_undirectedSelfLoopCount",0),lt(this,"_edgeKeyGenerator",i),lt(this,"_options",n),di.forEach(s=>lt(this,s,this[s])),ht(this,"order",()=>this._nodes.size),ht(this,"size",()=>this._edges.size),ht(this,"directedSize",()=>this._directedSize),ht(this,"undirectedSize",()=>this._undirectedSize),ht(this,"selfLoopCount",()=>this._directedSelfLoopCount+this._undirectedSelfLoopCount),ht(this,"directedSelfLoopCount",()=>this._directedSelfLoopCount),ht(this,"undirectedSelfLoopCount",()=>this._undirectedSelfLoopCount),ht(this,"multi",this._options.multi),ht(this,"type",this._options.type),ht(this,"allowSelfLoops",this._options.allowSelfLoops),ht(this,"implementation",()=>"graphology")}_resetInstanceCounters(){this._directedSize=0,this._undirectedSize=0,this._directedSelfLoopCount=0,this._undirectedSelfLoopCount=0}hasNode(n){return this._nodes.has(""+n)}hasDirectedEdge(n,t){if(this.type==="undirected")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&!a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.out.hasOwnProperty(t):!1}throw new Q(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasUndirectedEdge(n,t){if(this.type==="directed")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.undirected.hasOwnProperty(t):!1}throw new Q(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasEdge(n,t){if(arguments.length===1){const e=""+n;return this._edges.has(e)}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?typeof e.out<"u"&&e.out.hasOwnProperty(t)||typeof e.undirected<"u"&&e.undirected.hasOwnProperty(t):!1}throw new Q(`Graph.hasEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}directedEdge(n,t){if(this.type==="undirected")return;if(n=""+n,t=""+t,this.multi)throw new ie("Graph.directedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.directedEdges instead.");const e=this._nodes.get(n);if(!e)throw new Y(`Graph.directedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new Y(`Graph.directedEdge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||void 0;if(a)return a.key}undirectedEdge(n,t){if(this.type==="directed")return;if(n=""+n,t=""+t,this.multi)throw new ie("Graph.undirectedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.undirectedEdges instead.");const e=this._nodes.get(n);if(!e)throw new Y(`Graph.undirectedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new Y(`Graph.undirectedEdge: could not find the "${t}" target node in the graph.`);const a=e.undirected&&e.undirected[t]||void 0;if(a)return a.key}edge(n,t){if(this.multi)throw new ie("Graph.edge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.edges instead.");n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.edge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new Y(`Graph.edge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||e.undirected&&e.undirected[t]||void 0;if(a)return a.key}areDirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areDirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in||t in e.out}areOutNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areOutNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.out}areInNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areInNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in}areUndirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areUndirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="directed"?!1:t in e.undirected}areNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&(t in e.in||t in e.out)||this.type!=="directed"&&t in e.undirected}areInboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areInboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.in||this.type!=="directed"&&t in e.undirected}areOutboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new Y(`Graph.areOutboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.out||this.type!=="directed"&&t in e.undirected}inDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree}outDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree}directedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.directedDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree}undirectedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.undirectedDegree: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree}inboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree),e}outboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.outDegree),e}degree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.degree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree),e}inDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree-t.directedLoops}outDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree-t.directedLoops}directedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.directedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree-t.directedLoops*2}undirectedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.undirectedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree-t.undirectedLoops*2}inboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.inboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree,a+=t.directedLoops),e-a}outboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.outboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.outDegree,a+=t.directedLoops),e-a}degreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.degreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree,a+=t.directedLoops*2),e-a}source(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.source: could not find the "${n}" edge in the graph.`);return t.source.key}target(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.target: could not find the "${n}" edge in the graph.`);return t.target.key}extremities(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.extremities: could not find the "${n}" edge in the graph.`);return[t.source.key,t.target.key]}opposite(n,t){n=""+n,t=""+t;const e=this._edges.get(t);if(!e)throw new Y(`Graph.opposite: could not find the "${t}" edge in the graph.`);const a=e.source.key,i=e.target.key;if(n===a)return i;if(n===i)return a;throw new Y(`Graph.opposite: the "${n}" node is not attached to the "${t}" edge (${a}, ${i}).`)}hasExtremity(n,t){n=""+n,t=""+t;const e=this._edges.get(n);if(!e)throw new Y(`Graph.hasExtremity: could not find the "${n}" edge in the graph.`);return e.source.key===t||e.target.key===t}isUndirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.isUndirected: could not find the "${n}" edge in the graph.`);return t.undirected}isDirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.isDirected: could not find the "${n}" edge in the graph.`);return!t.undirected}isSelfLoop(n){n=""+n;const t=this._edges.get(n);if(!t)throw new Y(`Graph.isSelfLoop: could not find the "${n}" edge in the graph.`);return t.source===t.target}addNode(n,t){return Gu(this,n,t).key}mergeNode(n,t){if(t&&!et(t))throw new Q(`Graph.mergeNode: invalid attributes. Expecting an object but got "${t}"`);n=""+n,t=t||{};let e=this._nodes.get(n);return e?(t&&(Ve(e.attributes,t),this.emit("nodeAttributesUpdated",{type:"merge",key:n,attributes:e.attributes,data:t})),[n,!1]):(e=new this.NodeDataClass(n,t),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:t}),[n,!0])}updateNode(n,t){if(t&&typeof t!="function")throw new Q(`Graph.updateNode: invalid updater function. Expecting a function but got "${t}"`);n=""+n;let e=this._nodes.get(n);if(e){if(t){const i=e.attributes;e.attributes=t(i),this.emit("nodeAttributesUpdated",{type:"replace",key:n,attributes:e.attributes})}return[n,!1]}const a=t?t({}):{};return e=new this.NodeDataClass(n,a),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:a}),[n,!0]}dropNode(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new Y(`Graph.dropNode: could not find the "${n}" node in the graph.`);let e;if(this.type!=="undirected"){for(const a in t.out){e=t.out[a];do Zt(this,e),e=e.next;while(e)}for(const a in t.in){e=t.in[a];do Zt(this,e),e=e.next;while(e)}}if(this.type!=="directed")for(const a in t.undirected){e=t.undirected[a];do Zt(this,e),e=e.next;while(e)}this._nodes.delete(n),this.emit("nodeDropped",{key:n,attributes:t.attributes})}dropEdge(n){let t;if(arguments.length>1){const e=""+arguments[0],a=""+arguments[1];if(t=dt(this,e,a,this.type),!t)throw new Y(`Graph.dropEdge: could not find the "${e}" -> "${a}" edge in the graph.`)}else if(n=""+n,t=this._edges.get(n),!t)throw new Y(`Graph.dropEdge: could not find the "${n}" edge in the graph.`);return Zt(this,t),this}dropDirectedEdge(n,t){if(arguments.length<2)throw new ie("Graph.dropDirectedEdge: it does not make sense to try and drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new ie("Graph.dropDirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");n=""+n,t=""+t;const e=dt(this,n,t,"directed");if(!e)throw new Y(`Graph.dropDirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Zt(this,e),this}dropUndirectedEdge(n,t){if(arguments.length<2)throw new ie("Graph.dropUndirectedEdge: it does not make sense to drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new ie("Graph.dropUndirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");const e=dt(this,n,t,"undirected");if(!e)throw new Y(`Graph.dropUndirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Zt(this,e),this}clear(){this._edges.clear(),this._nodes.clear(),this._resetInstanceCounters(),this.emit("cleared")}clearEdges(){const n=this._nodes.values();let t;for(;t=n.next(),t.done!==!0;)t.value.clear();this._edges.clear(),this._resetInstanceCounters(),this.emit("edgesCleared")}getAttribute(n){return this._attributes[n]}getAttributes(){return this._attributes}hasAttribute(n){return this._attributes.hasOwnProperty(n)}setAttribute(n,t){return this._attributes[n]=t,this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}updateAttribute(n,t){if(typeof t!="function")throw new Q("Graph.updateAttribute: updater should be a function.");const e=this._attributes[n];return this._attributes[n]=t(e),this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}removeAttribute(n){return delete this._attributes[n],this.emit("attributesUpdated",{type:"remove",attributes:this._attributes,name:n}),this}replaceAttributes(n){if(!et(n))throw new Q("Graph.replaceAttributes: provided attributes are not a plain object.");return this._attributes=n,this.emit("attributesUpdated",{type:"replace",attributes:this._attributes}),this}mergeAttributes(n){if(!et(n))throw new Q("Graph.mergeAttributes: provided attributes are not a plain object.");return Ve(this._attributes,n),this.emit("attributesUpdated",{type:"merge",attributes:this._attributes,data:n}),this}updateAttributes(n){if(typeof n!="function")throw new Q("Graph.updateAttributes: provided updater is not a function.");return this._attributes=n(this._attributes),this.emit("attributesUpdated",{type:"update",attributes:this._attributes}),this}updateEachNodeAttributes(n,t){if(typeof n!="function")throw new Q("Graph.updateEachNodeAttributes: expecting an updater function.");if(t&&!ui(t))throw new Q("Graph.updateEachNodeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._nodes.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,i.attributes=n(i.key,i.attributes);this.emit("eachNodeAttributesUpdated",{hints:t||null})}updateEachEdgeAttributes(n,t){if(typeof n!="function")throw new Q("Graph.updateEachEdgeAttributes: expecting an updater function.");if(t&&!ui(t))throw new Q("Graph.updateEachEdgeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._edges.values();let a,i,s,o;for(;a=e.next(),a.done!==!0;)i=a.value,s=i.source,o=i.target,i.attributes=n(i.key,i.attributes,s.key,o.key,s.attributes,o.attributes,i.undirected);this.emit("eachEdgeAttributesUpdated",{hints:t||null})}forEachAdjacencyEntry(n){if(typeof n!="function")throw new Q("Graph.forEachAdjacencyEntry: expecting a callback.");jn(!1,!1,!1,this,n)}forEachAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new Q("Graph.forEachAdjacencyEntryWithOrphans: expecting a callback.");jn(!1,!1,!0,this,n)}forEachAssymetricAdjacencyEntry(n){if(typeof n!="function")throw new Q("Graph.forEachAssymetricAdjacencyEntry: expecting a callback.");jn(!1,!0,!1,this,n)}forEachAssymetricAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new Q("Graph.forEachAssymetricAdjacencyEntryWithOrphans: expecting a callback.");jn(!1,!0,!0,this,n)}nodes(){return Array.from(this._nodes.keys())}forEachNode(n){if(typeof n!="function")throw new Q("Graph.forEachNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)}findNode(n){if(typeof n!="function")throw new Q("Graph.findNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return a.key}mapNodes(n){if(typeof n!="function")throw new Q("Graph.mapNode: expecting a callback.");const t=this._nodes.values();let e,a;const i=new Array(this.order);let s=0;for(;e=t.next(),e.done!==!0;)a=e.value,i[s++]=n(a.key,a.attributes);return i}someNode(n){if(typeof n!="function")throw new Q("Graph.someNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return!0;return!1}everyNode(n){if(typeof n!="function")throw new Q("Graph.everyNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,!n(a.key,a.attributes))return!1;return!0}filterNodes(n){if(typeof n!="function")throw new Q("Graph.filterNodes: expecting a callback.");const t=this._nodes.values();let e,a;const i=[];for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)&&i.push(a.key);return i}reduceNodes(n,t){if(typeof n!="function")throw new Q("Graph.reduceNodes: expecting a callback.");if(arguments.length<2)throw new Q("Graph.reduceNodes: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.");let e=t;const a=this._nodes.values();let i,s;for(;i=a.next(),i.done!==!0;)s=i.value,e=n(e,s.key,s.attributes);return e}nodeEntries(){const n=this._nodes.values();return{[Symbol.iterator](){return this},next(){const t=n.next();if(t.done)return t;const e=t.value;return{value:{node:e.key,attributes:e.attributes},done:!1}}}}export(){const n=new Array(this._nodes.size);let t=0;this._nodes.forEach((a,i)=>{n[t++]=Du(i,a)});const e=new Array(this._edges.size);return t=0,this._edges.forEach((a,i)=>{e[t++]=Cu(this.type,i,a)}),{options:{type:this.type,multi:this.multi,allowSelfLoops:this.allowSelfLoops},attributes:this.getAttributes(),nodes:n,edges:e}}import(n,t=!1){if(n instanceof Pe)return n.forEachNode((l,u)=>{t?this.mergeNode(l,u):this.addNode(l,u)}),n.forEachEdge((l,u,d,c,h,g,v)=>{t?v?this.mergeUndirectedEdgeWithKey(l,d,c,u):this.mergeDirectedEdgeWithKey(l,d,c,u):v?this.addUndirectedEdgeWithKey(l,d,c,u):this.addDirectedEdgeWithKey(l,d,c,u)}),this;if(!et(n))throw new Q("Graph.import: invalid argument. Expecting a serialized graph or, alternatively, a Graph instance.");if(n.attributes){if(!et(n.attributes))throw new Q("Graph.import: invalid attributes. Expecting a plain object.");t?this.mergeAttributes(n.attributes):this.replaceAttributes(n.attributes)}let e,a,i,s,o;if(n.nodes){if(i=n.nodes,!Array.isArray(i))throw new Q("Graph.import: invalid nodes. Expecting an array.");for(e=0,a=i.length;e<a;e++){s=i[e],ku(s);const{key:l,attributes:u}=s;t?this.mergeNode(l,u):this.addNode(l,u)}}if(n.edges){let l=!1;if(this.type==="undirected"&&(l=!0),i=n.edges,!Array.isArray(i))throw new Q("Graph.import: invalid edges. Expecting an array.");for(e=0,a=i.length;e<a;e++){o=i[e],Lu(o);const{source:u,target:d,attributes:c,undirected:h=l}=o;let g;"key"in o?(g=t?h?this.mergeUndirectedEdgeWithKey:this.mergeDirectedEdgeWithKey:h?this.addUndirectedEdgeWithKey:this.addDirectedEdgeWithKey,g.call(this,o.key,u,d,c)):(g=t?h?this.mergeUndirectedEdge:this.mergeDirectedEdge:h?this.addUndirectedEdge:this.addDirectedEdge,g.call(this,u,d,c))}}return this}nullCopy(n){const t=new Pe(Ve({},this._options,n));return t.replaceAttributes(Ve({},this.getAttributes())),t}emptyCopy(n){const t=this.nullCopy(n);return this._nodes.forEach((e,a)=>{const i=Ve({},e.attributes);e=new t.NodeDataClass(a,i),t._nodes.set(a,e)}),t}copy(n){if(n=n||{},typeof n.type=="string"&&n.type!==this.type&&n.type!=="mixed")throw new ie(`Graph.copy: cannot create an incompatible copy from "${this.type}" type to "${n.type}" because this would mean losing information about the current graph.`);if(typeof n.multi=="boolean"&&n.multi!==this.multi&&n.multi!==!0)throw new ie("Graph.copy: cannot create an incompatible copy by downgrading a multi graph to a simple one because this would mean losing information about the current graph.");if(typeof n.allowSelfLoops=="boolean"&&n.allowSelfLoops!==this.allowSelfLoops&&n.allowSelfLoops!==!0)throw new ie("Graph.copy: cannot create an incompatible copy from a graph allowing self loops to one that does not because this would mean losing information about the current graph.");const t=this.emptyCopy(n),e=this._edges.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,$o(t,"copy",!1,i.undirected,i.key,i.source.key,i.target.key,Ve({},i.attributes));return t}toJSON(){return this.export()}toString(){return"[object Graph]"}inspect(){const n={};this._nodes.forEach((i,s)=>{n[s]=i.attributes});const t={},e={};this._edges.forEach((i,s)=>{const o=i.undirected?"--":"->";let l="",u=i.source.key,d=i.target.key,c;i.undirected&&u>d&&(c=u,u=d,d=c);const h=`(${u})${o}(${d})`;s.startsWith("geid_")?this.multi&&(typeof e[h]>"u"?e[h]=0:e[h]++,l+=`${e[h]}. `):l+=`[${s}]: `,l+=h,t[l]=i.attributes});const a={};for(const i in this)this.hasOwnProperty(i)&&!di.has(i)&&typeof this[i]!="function"&&typeof i!="symbol"&&(a[i]=this[i]);return a.attributes=this._attributes,a.nodes=n,a.edges=t,lt(a,"constructor",this.constructor),a}}typeof Symbol<"u"&&(Pe.prototype[Symbol.for("nodejs.util.inspect.custom")]=Pe.prototype.inspect);Fu.forEach(r=>{["add","merge","update"].forEach(n=>{const t=r.name(n),e=n==="add"?$o:zu;r.generateKey?Pe.prototype[t]=function(a,i,s){return e(this,t,!0,(r.type||this.type)==="undirected",null,a,i,s,n==="update")}:Pe.prototype[t]=function(a,i,s,o){return e(this,t,!1,(r.type||this.type)==="undirected",a,i,s,o,n==="update")}})});Vl(Pe);ru(Pe);yu(Pe);Ru(Pe);class Vo extends Pe{constructor(n){const t=Ve({type:"directed"},n);if("multi"in t&&t.multi!==!1)throw new Q("DirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="directed")throw new Q('DirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class qo extends Pe{constructor(n){const t=Ve({type:"undirected"},n);if("multi"in t&&t.multi!==!1)throw new Q("UndirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="undirected")throw new Q('UndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class Xo extends Pe{constructor(n){const t=Ve({multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Q("MultiGraph.from: inconsistent indication that the graph should be simple in given options!");super(t)}}class Yo extends Pe{constructor(n){const t=Ve({type:"directed",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Q("MultiDirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="directed")throw new Q('MultiDirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class Ko extends Pe{constructor(n){const t=Ve({type:"undirected",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Q("MultiUndirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="undirected")throw new Q('MultiUndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}function hn(r){r.from=function(n,t){const e=Ve({},n.options,t),a=new r(e);return a.import(n),a}}hn(Pe);hn(Vo);hn(qo);hn(Xo);hn(Yo);hn(Ko);Pe.Graph=Pe;Pe.DirectedGraph=Vo;Pe.UndirectedGraph=qo;Pe.MultiGraph=Xo;Pe.MultiDirectedGraph=Yo;Pe.MultiUndirectedGraph=Ko;Pe.InvalidArgumentsGraphError=Q;Pe.NotFoundGraphError=Y;Pe.UsageGraphError=ie;function oa(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function La(r,n){if(r){if(typeof r=="string")return oa(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?oa(r,n):void 0}}function Mu(r){if(Array.isArray(r))return r}function Wu(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n===0){if(Object(t)!==t)return;l=!1}else for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function Bu(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function ze(r,n){return Mu(r)||Wu(r,n)||La(r,n)||Bu()}function $(r,n){var t=typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(!t){if(Array.isArray(r)||(t=La(r))||n){t&&(r=t);var e=0,a=function(){};return{s:a,n:function(){return e>=r.length?{done:!0}:{done:!1,value:r[e++]}},e:function(l){throw l},f:a}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var i,s=!0,o=!1;return{s:function(){t=t.call(r)},n:function(){var l=t.next();return s=l.done,l},e:function(l){o=!0,i=l},f:function(){try{s||t.return==null||t.return()}finally{if(o)throw i}}}}function ft(){return Float32Array.of(1,0,0,0,1,0,0,0,1)}function Hn(r,n,t){return r[0]=n,r[4]=typeof t=="number"?t:n,r}function hi(r,n){var t=Math.sin(n),e=Math.cos(n);return r[0]=e,r[1]=t,r[3]=-t,r[4]=e,r}function fi(r,n,t){return r[6]=n,r[7]=t,r}function Ct(r,n){var t=r[0],e=r[1],a=r[2],i=r[3],s=r[4],o=r[5],l=r[6],u=r[7],d=r[8],c=n[0],h=n[1],g=n[2],v=n[3],_=n[4],b=n[5],f=n[6],y=n[7],m=n[8];return r[0]=c*t+h*i+g*l,r[1]=c*e+h*s+g*u,r[2]=c*a+h*o+g*d,r[3]=v*t+_*i+b*l,r[4]=v*e+_*s+b*u,r[5]=v*a+_*o+b*d,r[6]=f*t+y*i+m*l,r[7]=f*e+y*s+m*u,r[8]=f*a+y*o+m*d,r}function Zo(r,n){var t=Math.cos(n),e=Math.sin(n);return{x:t*r.x+e*r.y,y:-e*r.x+t*r.y}}function Pn(r,n){var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:1,e=r[0],a=r[1],i=r[3],s=r[4],o=r[6],l=r[7],u=n.x,d=n.y;return{x:u*e+d*i+o*t,y:u*a+d*s+l*t}}function Ou(r,n){var t=r.height/r.width,e=n.height/n.width;return t<1&&e>1||t>1&&e<1?1:Math.min(Math.max(e,1/e),Math.max(1/t,t))}function Ot(r,n,t,e,a){var i=r.angle,s=r.ratio,o=r.x,l=r.y,u=n.width,d=n.height,c=ft(),h=Math.min(u,d)-2*e,g=Ou(n,t);return a?(Ct(c,fi(ft(),o,l)),Ct(c,Hn(ft(),s)),Ct(c,hi(ft(),i)),Ct(c,Hn(ft(),u/h/2/g,d/h/2/g))):(Ct(c,Hn(ft(),2*(h/u)*g,2*(h/d)*g)),Ct(c,hi(ft(),-i)),Ct(c,Hn(ft(),1/s)),Ct(c,fi(ft(),-o,-l))),c}function Uu(r,n,t){var e=Pn(r,{x:Math.cos(n.angle),y:Math.sin(n.angle)},0),a=e.x,i=e.y;return 1/Math.sqrt(Math.pow(a,2)+Math.pow(i,2))/t.width}function Qo(r,n,t,e,a){var i=Math.floor(n/a*e),s=Math.floor(r.drawingBufferHeight/a-t/a*e);return[i,s]}var An={black:"#000000",silver:"#C0C0C0",gray:"#808080",grey:"#808080",white:"#FFFFFF",maroon:"#800000",red:"#FF0000",purple:"#800080",fuchsia:"#FF00FF",green:"#008000",lime:"#00FF00",olive:"#808000",yellow:"#FFFF00",navy:"#000080",blue:"#0000FF",teal:"#008080",aqua:"#00FFFF",darkblue:"#00008B",mediumblue:"#0000CD",darkgreen:"#006400",darkcyan:"#008B8B",deepskyblue:"#00BFFF",darkturquoise:"#00CED1",mediumspringgreen:"#00FA9A",springgreen:"#00FF7F",cyan:"#00FFFF",midnightblue:"#191970",dodgerblue:"#1E90FF",lightseagreen:"#20B2AA",forestgreen:"#228B22",seagreen:"#2E8B57",darkslategray:"#2F4F4F",darkslategrey:"#2F4F4F",limegreen:"#32CD32",mediumseagreen:"#3CB371",turquoise:"#40E0D0",royalblue:"#4169E1",steelblue:"#4682B4",darkslateblue:"#483D8B",mediumturquoise:"#48D1CC",indigo:"#4B0082",darkolivegreen:"#556B2F",cadetblue:"#5F9EA0",cornflowerblue:"#6495ED",rebeccapurple:"#663399",mediumaquamarine:"#66CDAA",dimgray:"#696969",dimgrey:"#696969",slateblue:"#6A5ACD",olivedrab:"#6B8E23",slategray:"#708090",slategrey:"#708090",lightslategray:"#778899",lightslategrey:"#778899",mediumslateblue:"#7B68EE",lawngreen:"#7CFC00",chartreuse:"#7FFF00",aquamarine:"#7FFFD4",skyblue:"#87CEEB",lightskyblue:"#87CEFA",blueviolet:"#8A2BE2",darkred:"#8B0000",darkmagenta:"#8B008B",saddlebrown:"#8B4513",darkseagreen:"#8FBC8F",lightgreen:"#90EE90",mediumpurple:"#9370DB",darkviolet:"#9400D3",palegreen:"#98FB98",darkorchid:"#9932CC",yellowgreen:"#9ACD32",sienna:"#A0522D",brown:"#A52A2A",darkgray:"#A9A9A9",darkgrey:"#A9A9A9",lightblue:"#ADD8E6",greenyellow:"#ADFF2F",paleturquoise:"#AFEEEE",lightsteelblue:"#B0C4DE",powderblue:"#B0E0E6",firebrick:"#B22222",darkgoldenrod:"#B8860B",mediumorchid:"#BA55D3",rosybrown:"#BC8F8F",darkkhaki:"#BDB76B",mediumvioletred:"#C71585",indianred:"#CD5C5C",peru:"#CD853F",chocolate:"#D2691E",tan:"#D2B48C",lightgray:"#D3D3D3",lightgrey:"#D3D3D3",thistle:"#D8BFD8",orchid:"#DA70D6",goldenrod:"#DAA520",palevioletred:"#DB7093",crimson:"#DC143C",gainsboro:"#DCDCDC",plum:"#DDA0DD",burlywood:"#DEB887",lightcyan:"#E0FFFF",lavender:"#E6E6FA",darksalmon:"#E9967A",violet:"#EE82EE",palegoldenrod:"#EEE8AA",lightcoral:"#F08080",khaki:"#F0E68C",aliceblue:"#F0F8FF",honeydew:"#F0FFF0",azure:"#F0FFFF",sandybrown:"#F4A460",wheat:"#F5DEB3",beige:"#F5F5DC",whitesmoke:"#F5F5F5",mintcream:"#F5FFFA",ghostwhite:"#F8F8FF",salmon:"#FA8072",antiquewhite:"#FAEBD7",linen:"#FAF0E6",lightgoldenrodyellow:"#FAFAD2",oldlace:"#FDF5E6",magenta:"#FF00FF",deeppink:"#FF1493",orangered:"#FF4500",tomato:"#FF6347",hotpink:"#FF69B4",coral:"#FF7F50",darkorange:"#FF8C00",lightsalmon:"#FFA07A",orange:"#FFA500",lightpink:"#FFB6C1",pink:"#FFC0CB",gold:"#FFD700",peachpuff:"#FFDAB9",navajowhite:"#FFDEAD",moccasin:"#FFE4B5",bisque:"#FFE4C4",mistyrose:"#FFE4E1",blanchedalmond:"#FFEBCD",papayawhip:"#FFEFD5",lavenderblush:"#FFF0F5",seashell:"#FFF5EE",cornsilk:"#FFF8DC",lemonchiffon:"#FFFACD",floralwhite:"#FFFAF0",snow:"#FFFAFA",lightyellow:"#FFFFE0",ivory:"#FFFFF0"},Jo=new Int8Array(4),nr=new Int32Array(Jo.buffer,0,1),es=new Float32Array(Jo.buffer,0,1),ju=/^\s*rgba?\s*\(/,Hu=/^\s*rgba?\s*\(\s*([0-9]*)\s*,\s*([0-9]*)\s*,\s*([0-9]*)(?:\s*,\s*(.*)?)?\)\s*$/;function pr(r){var n=0,t=0,e=0,a=1,i=r.toLowerCase();if(i==="transparent")return{r:0,g:0,b:0,a:0};if(i in An)return pr(An[i]);if(r[0]==="#")r.length===4?(n=parseInt(r.charAt(1)+r.charAt(1),16),t=parseInt(r.charAt(2)+r.charAt(2),16),e=parseInt(r.charAt(3)+r.charAt(3),16)):(n=parseInt(r.charAt(1)+r.charAt(2),16),t=parseInt(r.charAt(3)+r.charAt(4),16),e=parseInt(r.charAt(5)+r.charAt(6),16)),r.length===9&&(a=parseInt(r.charAt(7)+r.charAt(8),16)/255);else if(ju.test(r)){var s=r.match(Hu);s&&(n=+s[1],t=+s[2],e=+s[3],s[4]&&(a=+s[4]))}return{r:n,g:t,b:e,a}}function $u(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=pr(r),e=t.r,a=t.g,i=t.b,s=t.a;return n?[e/255*s,a/255*s,i/255*s,s]:[e/255,a/255,i/255,s]}var an={};for(var $n in An)an[$n]=yt(An[$n]),an[An[$n]]=an[$n];function Vu(r,n,t,e,a){return nr[0]=e<<24|t<<16|n<<8|r,nr[0]=nr[0]&4278190079,es[0]}function yt(r){if(r=r.toLowerCase(),typeof an[r]<"u")return an[r];var n=pr(r),t=n.r,e=n.g,a=n.b,i=n.a;i=i*255|0;var s=Vu(t,e,a,i);return an[r]=s,s}function Ht(r,n){es[0]=yt(r);var t=nr[0],e=t&255,a=t>>8&255,i=t>>16&255,s=t>>24&255;return[e,a,i,s]}function dr(r){var n=r>>>8&255,t=r>>>16&255,e=r>>>24&255,a=r&255;return(a<<24|e<<16|t<<8|n)>>>0}function ts(r,n,t,e){return(t<<24|n<<16|r<<8|e)>>>0}function qu(r,n,t,e,a,i){var s=Qo(r,t,e,a,i),o=ze(s,2),l=o[0],u=o[1],d=new Uint8Array(4);r.bindFramebuffer(r.FRAMEBUFFER,n),r.readPixels(l,u,1,1,r.RGBA,r.UNSIGNED_BYTE,d);var c=ze(d,4),h=c[0],g=c[1],v=c[2],_=c[3];return[h,g,v,_]}function Xu(r){var n=pr(r),t=n.r,e=n.g,a=n.b,i=n.a,s=(t/255).toFixed(6),o=(e/255).toFixed(6),l=(a/255).toFixed(6),u=i.toFixed(6);return"vec4(".concat(s,", ").concat(o,", ").concat(l,", ").concat(u,")")}function Yu(r,n){if(typeof r!="object"||!r)return r;var t;if(typeof Symbol<"u"&&(t=r[Symbol.toPrimitive])!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return String(r)}function ns(r){var n=Yu(r,"string");return typeof n=="symbol"?n:n+""}function F(r,n,t){return(n=ns(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function gi(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function K(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?gi(Object(t),!0).forEach(function(e){F(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):gi(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function Te(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function pi(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,ns(e.key),e)}}function Se(r,n,t){return n&&pi(r.prototype,n),t&&pi(r,t),Object.defineProperty(r,"prototype",{writable:!1}),r}function on(r){return on=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},on(r)}function rs(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(rs=function(){return!!r})()}function Ku(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function Zu(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return Ku(r)}function Xe(r,n,t){return n=on(n),Zu(r,rs()?Reflect.construct(n,t||[],on(r).constructor):n.apply(r,t))}function sa(r,n){return sa=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},sa(r,n)}function Ye(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&sa(r,n)}function Qu(r){if(Array.isArray(r))return oa(r)}function Ju(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function ed(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function oe(r){return Qu(r)||Ju(r)||La(r)||ed()}function Le(r){"@babel/helpers - typeof";return Le=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},Le(r)}function Lt(r){return Le(r)==="object"&&r!==null&&"attribute"in r}function td(){var r=`
float sdf_circle(vec2 uv, float size) {
  return length(uv) - size;
}
`;return{name:"circle",glsl:r,uniforms:[]}}function as(r){var n,t=WebGL2RenderingContext,e=t.UNSIGNED_BYTE,a=(n=void 0)!==null&&n!==void 0?n:{attribute:"color"};if(!Lt(a)){var i=a,s=`
vec4 layer_fill() {
  return `.concat(Xu(i),`;
}
`);return{name:"fill",uniforms:[],attributes:[],glsl:s}}var o=a.attribute,l=`
vec4 layer_fill(vec4 v_fillColor) {
  return v_fillColor;
}
`;return{name:"fill",uniforms:[],attributes:[{name:"fillColor",size:4,type:e,normalized:!0,source:o}],glsl:l}}function fn(r){{var n=`
// Plain solid color layer
vec4 layer_plain(EdgeContext ctx) {
  return v_color;
}
`;return{name:"plain",glsl:n,uniforms:[],attributes:[]}}}function is(){var r=`
// Position at parameter t ∈ [0, 1]
vec2 path_straight_position(float t, vec2 source, vec2 target) {
  return mix(source, target, t);
}

// Total length of the path (analytical - more efficient than sampling)
float path_straight_length(vec2 source, vec2 target) {
  return length(target - source);
}
`;return{name:"straight",segments:1,minBodyLengthRatio:0,linearParameterization:!0,glsl:r,uniforms:[],attributes:[]}}function os(r){var n={},t=n.segments,e=t===void 0?32:t,a=`
const float LOOP_PI = 3.141592653589793;

float loopWorldRadius() {
  float nodeWorldRadius = v_sourceNodeSize * u_correctionRatio / u_sizeRatio;
  return max(v_loopRadius * nodeWorldRadius, 0.001);
}

// Cubic Bézier with P0 = P3 = source.
// Control points extend outward orthogonal to the node surface at exit/entry angles.
vec2 path_loop_position(float t, vec2 source, vec2 target) {
  float R = loopWorldRadius();
  float angle = v_loopAngle + (v_loopFixedOrientation > 0.5 ? u_cameraAngle : 0.0);
  float halfSpread = v_loopSpread * 0.5;

  float exitAngle = angle - halfSpread;
  float entryAngle = angle + halfSpread;

  // Control point distance: at t=0.5 the Bézier reaches 0.75 * cpDist * cos(halfSpread)
  // from source. Solve for cpDist so the loop tip reaches exactly R.
  float cpDist = R / (0.75 * cos(halfSpread));

  vec2 cp1 = source + cpDist * vec2(cos(exitAngle), sin(exitAngle));
  vec2 cp2 = source + cpDist * vec2(cos(entryAngle), sin(entryAngle));

  float u = 1.0 - t;
  vec2 d1 = cp1 - source;
  vec2 d2 = cp2 - source;
  return source + 3.0 * t * u * (u * d1 + t * d2);
}

// Approximate arc length via chord sampling
float path_loop_length(vec2 source, vec2 target) {
  float len = 0.0;
  vec2 prev = path_loop_position(0.0, source, target);
  const int STEPS = 16;
  for (int i = 1; i <= STEPS; i++) {
    float t = float(i) / float(STEPS);
    vec2 cur = path_loop_position(t, source, target);
    len += length(cur - prev);
    prev = cur;
  }
  return len;
}
`;return{name:"loop",segments:e,glsl:a,needsNodeSize:!0,uniforms:[],attributes:[{name:"loopRadius",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopAngle",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopSpread",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopFixedOrientation",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{loopRadius:{type:"number",default:4},loopAngle:{type:"number",default:Math.PI/4},loopSpread:{type:"number",default:80*Math.PI/180},loopFixedOrientation:{type:"number",default:0}},spread:{variable:"loopRadius",compute:function(s){return s+4}}}}function nd(r){return Le(r)==="object"&&"glsl"in r&&!("attributes"in r)}function rd(r){return Le(r)==="object"&&"glsl"in r&&!("attributes"in r)}var la={shapes:[td()],variables:{},layers:[as()],label:{},backdrop:{},labelAttachments:{}},rr={paths:[is(),os()],extremities:[],variables:{},layers:[fn()],defaultHead:"none",defaultTail:"none",label:{}},ua=["nodes","topNodes"],da=["edges","topEdges"],ca=[].concat(da,ua),ad={nodes:la,edges:rr,depthLayers:oe(ca)},id=function(n){return n},od=function(n){return n*n},sd=function(n){return n*(2-n)},ld=function(n){return(n*=2)<1?.5*n*n:-.5*(--n*(n-2)-1)},ud=function(n){return n*n*n},dd=function(n){return--n*n*n+1},cd=function(n){return(n*=2)<1?.5*n*n*n:.5*((n-=2)*n*n+2)},hd=function(n){return n===0?0:Math.pow(2,10*(n-1))},fd=function(n){return n===1?1:1-Math.pow(2,-10*n)},gd=function(n){return n===0?0:n===1?1:n<.5?Math.pow(2,10*(2*n-1))/2:(2-Math.pow(2,-10*(2*n-1)))/2},vi={linear:id,quadraticIn:od,quadraticOut:sd,quadraticInOut:ld,cubicIn:ud,cubicOut:dd,cubicInOut:cd,exponentialIn:hd,exponentialOut:fd,exponentialInOut:gd};function ss(r){return r?typeof r=="function"?r:vi[r]:vi.linear}function Pa(r){return Le(r)==="object"&&r!==null&&"attribute"in r}function ls(r){return typeof r=="function"}function us(r){return Le(r)==="object"&&r!==null&&"when"in r&&typeof r.when=="function"&&"then"in r}function ds(r){return Le(r)==="object"&&r!==null&&"whenState"in r&&"then"in r}function cs(r){return Le(r)==="object"&&r!==null&&"whenData"in r&&"then"in r}var pd={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,isDragged:!1},vd={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,parallelIndex:0,parallelCount:1},md={isIdle:!0,isPanning:!1,isZooming:!1,isDragging:!1,hasHovered:!1,hasHighlighted:!1};function bd(r){return K(K({},pd),r)}function yd(r){return K(K({},vd),r)}function mi(r){return K(K({},md),r)}var hs={x:{attribute:"x"},y:{attribute:"y"},size:{whenState:"isHovered",then:{attribute:"size",defaultValue:12},else:{attribute:"size",defaultValue:10}},color:{attribute:"color",defaultValue:"#666"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"},labelVisibility:{whenState:"isHovered",then:"visible",else:"auto"},backdropVisibility:{whenState:"isHovered",then:"visible",else:"hidden"},backdropColor:"#ffffff",backdropShadowColor:"rgba(0, 0, 0, 0.5)",backdropShadowBlur:12,backdropPadding:6},fs={size:{attribute:"size",defaultValue:1},color:{attribute:"color",defaultValue:"#ccc"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"}},bi={nodes:hs,edges:fs},Ir={nodes:K(K({},hs),{},{depth:{whenState:"isHovered",then:"topNodes",else:"nodes"}}),edges:K(K({},fs),{},{depth:{whenState:["isHighlighted","isHovered"],then:"topEdges",else:"edges"}})};function xd(r){return"min"in r||"max"in r||"minValue"in r||"maxValue"in r||"easing"in r}function _d(r){return"dict"in r}function vr(r,n){return typeof r=="string"?n[r]===!0:Array.isArray(r)?r.every(function(t){return n[t]===!0}):Le(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=ze(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function Td(r,n){var t=n[r.attribute];return t===void 0?r.defaultValue:t}function Sd(r,n,t){var e,a,i,s,o=n[r.attribute];if(o===void 0)return r.defaultValue;var l=Number(o);if(isNaN(l))return r.defaultValue;if(r.min===void 0&&r.max===void 0)return l;var u=(e=r.minValue)!==null&&e!==void 0?e:l,d=(a=r.maxValue)!==null&&a!==void 0?a:l;if(d===u){var c;return(c=r.min)!==null&&c!==void 0?c:l}var h=(l-u)/(d-u);h=Math.max(0,Math.min(1,h));var g=ss(r.easing);h=g(h);var v=(i=r.min)!==null&&i!==void 0?i:0,_=(s=r.max)!==null&&s!==void 0?s:1;return v+h*(_-v)}function Ed(r,n){var t=n[r.attribute];if(t===void 0)return r.defaultValue;var e=String(t);return e in r.dict?r.dict[e]:r.defaultValue}function wd(r,n,t){return _d(r)?Ed(r,n):xd(r)?Sd(r,n):Td(r,n)}function gs(r,n){return typeof r=="string"?!!n[r]:Array.isArray(r)?r.every(function(t){return!!n[t]}):Le(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=ze(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function ar(r,n,t,e,a,i){if(r==null)return i;if(Le(r)!=="object"&&typeof r!="function")return r;if(us(r)){var s=r.when(n,t,e,a)?r.then:r.else;return s===void 0?i:ar(s,n,t,e,a,i)}if(ds(r)){var o=vr(r.whenState,t)?r.then:r.else;return o===void 0?i:ar(o,n,t,e,a,i)}if(cs(r)){var l=gs(r.whenData,n)?r.then:r.else;return l===void 0?i:ar(l,n,t,e,a,i)}if(ls(r)){var u=r(n,t,e,a);return u??i}if(Pa(r)){var d=wd(r,n);return d??i}return r}function gt(r){if(r==null)return"static";if(us(r))return"graph-state";if(ds(r)){var n=gt(r.then),t=r.else!==void 0?gt(r.else):"static";return ut("item-state",ut(n,t))}if(cs(r)){var e=gt(r.then),a=r.else!==void 0?gt(r.else):"static";return ut(e,a)}return ls(r)?"graph-state":(Pa(r),"static")}function ut(r,n){return r==="graph-state"||n==="graph-state"?"graph-state":r==="item-state"||n==="item-state"?"item-state":"static"}function yi(r){if(!r)return{dependency:"static",xAttribute:null,yAttribute:null};var n=Array.isArray(r)?r:[r],t="static",e=null,a=null,i=$(n),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if("matchData"in o&&"cases"in o)for(var l=o.cases,u=0,d=Object.values(l);u<d.length;u++)for(var c=d[u],h=0,g=Object.values(c);h<g.length;h++){var v=g[h];t=ut(t,gt(v))}else if("matchState"in o&&"cases"in o){t=ut(t,"item-state");for(var _=o.cases,b=0,f=Object.values(_);b<f.length;b++)for(var y=f[b],m=0,p=Object.values(y);m<p.length;m++){var x=p[m];t=ut(t,gt(x))}}else if("when"in o&&"then"in o)t="graph-state";else if("whenState"in o){t=ut(t,"item-state");var T=o.then;if(T&&Le(T)==="object")for(var E=0,A=Object.values(T);E<A.length;E++){var C=A[E];t=ut(t,gt(C))}var R=o.else;if(R&&Le(R)==="object")for(var z=0,k=Object.values(R);z<k.length;z++){var S=k[z];t=ut(t,gt(S))}}else if("whenData"in o){var N=o.then;if(N&&Le(N)==="object")for(var M=0,I=Object.values(N);M<I.length;M++){var w=I[M];t=ut(t,gt(w))}var P=o.else;if(P&&Le(P)==="object")for(var L=0,W=Object.values(P);L<W.length;L++){var H=W[L];t=ut(t,gt(H))}}else for(var j=0,U=Object.entries(o);j<U.length;j++){var q=ze(U[j],2),Z=q[0],ce=q[1];if(!Fa.has(Z)&&(t=ut(t,gt(ce)),(Z==="x"||Z==="y")&&Pa(ce))){var pe=ce.attribute;Z==="x"&&!e&&(e=pe),Z==="y"&&!a&&(a=pe)}}}}catch(Ee){i.e(Ee)}finally{i.f()}return{dependency:t,xAttribute:e,yAttribute:a}}var kt={size:10,color:"#666",opacity:1,shape:"circle",rotationAlignment:"viewport",labelRotationAlignment:"viewport",visibility:"visible",depth:"nodes",zIndex:0,label:"",labelColor:"#000",labelSize:12,labelFont:"sans-serif",labelVisibility:"auto",labelPosition:"right",labelAngle:0,labelDepth:"nodes",backdropVisibility:"hidden",backdropColor:"transparent",backdropShadowColor:"transparent",backdropShadowBlur:0,backdropPadding:0,backdropBorderColor:"transparent",backdropBorderWidth:0,backdropCornerRadius:0,backdropLabelPadding:-1,backdropArea:"both",labelAttachment:null,labelAttachmentPlacement:"below"},Ia={size:1,color:"#ccc",opacity:1,path:"straight",selfLoopPath:"loop",parallelSpread:.25,tail:"none",head:"none",visibility:"visible",depth:"edges",zIndex:0,label:"",labelColor:"#666",labelVisibility:"auto",labelDepth:"edges"},Fa=new Set(["when","whenState","whenData","then","else"]),xi=Object.keys(kt),Ad=Object.values(kt),_i=Object.keys(Ia),Rd=Object.values(Ia);function Qt(r,n,t,e,a,i,s){for(var o in n){var l;if(!Fa.has(o)){var u=(l=r[o])!==null&&l!==void 0?l:s[o];r[o]=ar(n[o],t,e,a,i,u)}}"depth"in n&&!("labelDepth"in n)&&(r.labelDepth=r.depth)}function ps(r,n,t,e,a,i,s){var o=$(n),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if("matchData"in u&&"cases"in u){var d,c=String((d=t[u.matchData])!==null&&d!==void 0?d:""),h=u.cases;c in h&&Qt(r,h[c],t,e,a,i,s)}else if("matchState"in u&&"cases"in u){var g,v=String((g=e[u.matchState])!==null&&g!==void 0?g:""),_=u.cases;v in _&&Qt(r,_[v],t,e,a,i,s)}else if("when"in u&&"then"in u){var b=u.when;if(!b(t,e,a,i))continue;Qt(r,u.then,t,e,a,i,s)}else if("whenState"in u&&"then"in u){if(!vr(u.whenState,e))continue;Qt(r,u.then,t,e,a,i,s)}else if("whenData"in u&&"then"in u){if(!gs(u.whenData,t))continue;Qt(r,u.then,t,e,a,i,s)}else Qt(r,u,t,e,a,i,s)}}catch(f){o.e(f)}finally{o.f()}}function Ti(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=xi.length;l<u;l++)o[xi[l]]=Ad[l];if(o.x=void 0,o.y=void 0,o.labelBackgroundColor=void 0,o.labelBackgroundPadding=void 0,o.labelCursor=void 0,!r){var d,c,h,g,v;return o.x=(d=n.x)!==null&&d!==void 0?d:0,o.y=(c=n.y)!==null&&c!==void 0?c:0,s.size=(h=n.size)!==null&&h!==void 0?h:10,s.color=(g=n.color)!==null&&g!==void 0?g:"#666",s.label=(v=n.label)!==null&&v!==void 0?v:"",s}var _=Array.isArray(r)?r:[r];return ps(o,_,n,t,e,a,kt),s}function Si(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=_i.length;l<u;l++)o[_i[l]]=Rd[l];if(!r){var d,c,h;return s.size=(d=n.size)!==null&&d!==void 0?d:1,s.color=(c=n.color)!==null&&c!==void 0?c:"#ccc",s.label=(h=n.label)!==null&&h!==void 0?h:"",s}var g=Array.isArray(r)?r:[r];return ps(o,g,n,t,e,a,Ia),typeof o.labelPosition=="number"&&(o.labelPosition=void 0),s}function Dd(r,n,t){var e,a;if(r==null)return t;if(typeof r=="function")return(e=r(n))!==null&&e!==void 0?e:t;if(Le(r)==="object"&&"when"in r){var i,s=r,o=s.when(n),l=o?s.then:s.else;return l===void 0?t:typeof l=="function"?(i=l(n))!==null&&i!==void 0?i:t:l??t}if(Le(r)==="object"&&"whenState"in r){var u,d=r,c=vr(d.whenState,n),h=c?d.then:d.else;return h===void 0?t:typeof h=="function"?(u=h(n))!==null&&u!==void 0?u:t:h??t}return(a=r)!==null&&a!==void 0?a:t}function Ei(r,n){var t={};if(!r)return t;var e=Array.isArray(r)?r:[r],a=$(e),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;if("when"in s&&"then"in s){var o=s.when(n),l=o?s.then:s.else;l&&Le(l)==="object"&&Fr(t,l,n)}else if("whenState"in s&&"then"in s){var u=vr(s.whenState,n),d=u?s.then:s.else;d&&Le(d)==="object"&&Fr(t,d,n)}else Fr(t,s,n)}}catch(c){a.e(c)}finally{a.f()}return t}function Fr(r,n,t){for(var e=0,a=Object.entries(n);e<a.length;e++){var i=ze(a[e],2),s=i[0],o=i[1];Fa.has(s)||(r[s]=Dd(o,t))}}var Na=(function(r){function n(){var t;return Te(this,n),t=Xe(this,n),t.rawEmitter=t,t}return Ye(n,r),Se(n)})(Aa.EventEmitter),Cd=ad;function wi(r,n){var t=n.size;if(t!==0){var e=r.length;r.length+=t;var a=0;n.forEach(function(i){r[e+a]=i,a++})}}function kd(r){r=r||{};for(var n=0,t=arguments.length<=1?0:arguments.length-1;n<t;n++){var e=n+1<1||arguments.length<=n+1?void 0:arguments[n+1];e&&Object.assign(r,e)}return r}function xn(r,n){for(var t in n)if(Object.prototype.hasOwnProperty.call(n,t)&&n[t]!==r[t])return!0;return!1}function Ld(r,n){var t=r,e=n;for(var a in t)if(Object.prototype.hasOwnProperty.call(t,a)&&t[a]!==e[a])return!1;for(var i in e)if(Object.prototype.hasOwnProperty.call(e,i)&&e[i]!==t[i])return!1;return!0}function Jt(r,n,t){t?r.add(n):r.delete(n)}var Nr,Ai;function mr(){return Ai||(Ai=1,Nr=function(n){return n!==null&&typeof n=="object"&&typeof n.addUndirectedEdgeWithKey=="function"&&typeof n.dropNode=="function"&&typeof n.multi=="boolean"}),Nr}var Pd=mr();const Id=Ea(Pd);var Fd={easing:"quadraticInOut",duration:150};function Ut(r){return r.labelVisibility==="visible"&&r.visibility!=="hidden"}function Ri(r){return r.backdropVisibility==="visible"&&r.visibility!=="hidden"}function Gr(r){return[r.rotationAlignment==="graph"?1:0,r.labelRotationAlignment==="graph"?1:0]}function Di(r,n,t){var e=r[n];if(e)for(var a=0;a<e.length;a++){var i=e[a];if(!(t<i.offset||t>=i.offset+i.count)){if(i.count===1)e.splice(a,1);else if(t===i.offset)i.offset++,i.count--;else if(t===i.offset+i.count-1)i.count--;else{var s=t+1,o=i.offset+i.count-s;i.count=t-i.offset,e.splice(a+1,0,{offset:s,count:o})}return}}}function Ci(r,n,t){if(!r[n]){r[n]=[{offset:t,count:1}];return}for(var e=r[n],a=e.length,i=0;i<e.length;i++)if(t<e[i].offset){a=i;break}var s=a>0?e[a-1]:null,o=a<e.length?e[a]:null,l=s&&s.offset+s.count===t,u=o&&t+1===o.offset;l&&u?(s.count+=1+o.count,e.splice(a,1)):l?s.count++:u?(o.offset--,o.count++):e.splice(a,0,{offset:t,count:1})}function Nd(r){if(!Id(r))throw new Error("Sigma: invalid graph instance.")}function ha(r){var n=ze(r.x,2),t=n[0],e=n[1],a=ze(r.y,2),i=a[0],s=a[1],o=Math.max(e-t,s-i),l=(e+t)/2,u=(s+i)/2;(o===0||Math.abs(o)===1/0||isNaN(o))&&(o=1),isNaN(l)&&(l=0),isNaN(u)&&(u=0);var d=function(h){return{x:.5+(h.x-l)/o,y:.5+(h.y-u)/o}};return d.applyTo=function(c){c.x=.5+(c.x-l)/o,c.y=.5+(c.y-u)/o},d.inverse=function(c){return{x:l+o*(c.x-.5),y:u+o*(c.y-.5)}},d.ratio=o,d}var Ga={hideEdgesOnMove:!1,hideLabelsOnMove:!1,renderLabels:!0,renderEdgeLabels:!1,edgeLabelAnchors:"nodeLabels",enableEdgeEvents:!1,nodeLabelEvents:!1,edgeLabelEvents:!1,pickingDownSizingRatio:2,nodePickingPadding:0,edgePickingPadding:4,labelPickingPadding:10,stagePadding:30,minEdgeThickness:1.7,antiAliasingFeather:1,antialiasEdges:!0,antialiasNodes:!0,dragTimeout:100,draggedEventsTolerance:3,inertiaDuration:200,inertiaRatio:3,zoomDuration:250,zoomingRatio:1.7,doubleClickTimeout:300,doubleClickZoomingRatio:2.2,doubleClickZoomingDuration:200,tapMoveTolerance:10,zoomToSizeRatioFunction:Math.sqrt,itemSizesReference:"positions",autoRescale:!0,autoRescaleContent:"positions",enableNodeDrag:!1,getDraggedNodes:function(n){return[n]},dragPositionToAttributes:null,labelDensity:1,labelGridCellSize:100,labelRenderedSizeThreshold:6,labelPixelSnapping:!0,minCameraRatio:null,maxCameraRatio:null,enableCameraZooming:!0,enableCameraPanning:!0,enableCameraRotation:!0,enableCameraMouseRotation:!0,cameraPanBoundaries:null,gestureTarget:"graph",sharedGestureWheelMessage:"Use Ctrl + scroll to zoom the graph",sharedGestureAppleWheelMessage:"Use ⌘ + scroll to zoom the graph",sharedGestureTouchMessage:"Use two fingers to move the graph",allowInvalidContainer:!1,DEBUG_displayPickingLayer:!1,DEBUG_logShaders:!1,DEBUG_logRenderStats:!1,DEBUG_gpuTimerQueries:!1};function zr(r){if(typeof r.labelDensity!="number"||r.labelDensity<0)throw new Error("Settings: invalid `labelDensity`. Expecting a positive number.");var n=r.minCameraRatio,t=r.maxCameraRatio;if(typeof n=="number"&&typeof t=="number"&&t<n)throw new Error("Settings: invalid camera ratio boundaries. Expecting `maxCameraRatio` to be greater than `minCameraRatio`.")}function Gd(r){return kd({},Ga,r)}var zd=new Set(["italic","oblique"]),Md=new Set(["bold","bolder","lighter"]);function Mr(r){for(var n="normal",t="normal",e=r.trim(),a=e.split(/\s+/),i=0,s=0;s<a.length;s++){var o=a[s].toLowerCase();if(zd.has(o))t=o,i=s+1;else if(Md.has(o)||/^\d{3}$/.test(o))n=o,i=s+1;else if(o==="normal")i=s+1;else break}var l=a.slice(i).join(" ");return{family:l||e,weight:n,style:t}}function In(r,n,t){var e=document.createElement(r);if(n)for(var a in n)e.style[a]=n[a];if(t)for(var i in t)e.setAttribute(i,t[i]);return e}function fa(){return typeof window.devicePixelRatio<"u"?window.devicePixelRatio:1}function Wd(r){var n=r.type===WebGL2RenderingContext.FLOAT&&!r.normalized,t=r.type===WebGL2RenderingContext.UNSIGNED_BYTE&&r.size===4&&r.normalized;if(!n&&!t)throw new Error('Attribute "'.concat(r.name,'" is invalid: only non-normalized FLOAT and normalized UNSIGNED_BYTE with size 4 are supported.'));return r.normalized?1:r.size}function Wr(r){var n=0;return r.forEach(function(t){return n+=Wd(t)}),n}function vs(r,n,t){var e=r==="VERTEX"?n.VERTEX_SHADER:n.FRAGMENT_SHADER,a=n.createShader(e);if(a===null)throw new Error("loadShader: error while creating the shader");n.shaderSource(a,t),n.compileShader(a);var i=n.getShaderParameter(a,n.COMPILE_STATUS);if(!i){var s=n.getShaderInfoLog(a);throw n.deleteShader(a),new Error(`loadShader: error while compiling the shader:
`.concat(s,`
`).concat(t))}return a}function za(r,n){return vs("VERTEX",r,n)}function Ma(r,n){return vs("FRAGMENT",r,n)}function Wa(r,n){var t=r.createProgram();if(t===null)throw new Error("loadProgram: error while creating the program.");var e,a;for(e=0,a=n.length;e<a;e++)r.attachShader(t,n[e]);r.linkProgram(t);var i=r.getProgramParameter(t,r.LINK_STATUS);if(!i){var s=r.getProgramInfoLog(t);throw r.deleteProgram(t),new Error("loadProgram: error while linking the program: ".concat(s))}return t}function ki(r){var n=r.gl,t=r.buffer,e=r.program,a=r.vertexShader,i=r.fragmentShader;n.deleteShader(a),n.deleteShader(i),n.deleteProgram(e),n.deleteBuffer(t)}function Oe(r){return r%1===0?r.toFixed(1):r.toString()}var cr=new Map,ms=new Map,Bd=0;function bs(r,n){var t,e=(t=r.variables)===null||t===void 0||(t=t[n.source||n.name.replace(/^a_/,"")])===null||t===void 0?void 0:t.default,a=typeof e=="number"?e:typeof n.defaultValue=="number"?n.defaultValue:0;return Oe(a)}function br(r,n,t){var e,a=arguments.length>3&&arguments[3]!==void 0?arguments[3]:function(s){return"v_".concat(s.name.replace(/^a_/,""))},i=[n,t].concat(oe(r.uniforms.filter(function(s){return s.type==="float"}).map(function(s){var o;return Oe((o=s.value)!==null&&o!==void 0?o:0)})),oe(((e=r.attributes)!==null&&e!==void 0?e:[]).map(a)));return"sdf_".concat(r.name,"(").concat(i.join(", "),")")}function Od(r){var n,t=r.name,e=r.uniforms.filter(function(s){return s.type==="float"&&s.value!==void 0&&s.value!==0}).map(function(s){return"".concat(s.name.replace("u_",""),"=").concat(s.value)}).sort(),a=((n=r.attributes)!==null&&n!==void 0?n:[]).map(function(s){var o;return"".concat(s.name,"@").concat((o=s.source)!==null&&o!==void 0?o:"","=").concat(bs(r,s))}),i=[].concat(oe(e),oe(a));return i.length>0&&(t+="#"+i.join("#")),t}function Ud(r){var n=Od(r);if(!cr.has(n)){var t={},e=$(r.uniforms),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.type==="float"&&i.value!==void 0&&(t[i.name]=i.value)}}catch(s){e.e(s)}finally{e.f()}cr.set(n,{shape:r,uniformValues:t,slug:n}),ms.set(n,Bd++)}return n}function ir(r){var n;return(n=ms.get(r))!==null&&n!==void 0?n:-1}function ys(r){var n=[],t=new Set,e=new Set,a=/mat2 rotate2D\(float angle\)\s*\{[^}]+\}/,i=$(r),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if(!e.has(o.name)){e.add(o.name);var l=o.glsl;a.test(l)&&(t.has("rotate2D")?l=l.replace(a,""):t.add("rotate2D")),n.push(l)}}}catch(u){i.e(u)}finally{i.f()}return n.join(`
`)}function jd(){return ys(Array.from(cr.values()).map(function(r){return r.shape}))}function Hd(r){var n=Array.from(cr.entries());if(n.length===0)return`
float querySDF(int shapeId, vec2 uv, float size) {
  return length(uv) - size;
}
`;var t=n.map(function(e,a){var i=ze(e,2),s=i[0],o=i[1].shape,l=br(o,"uv","size",function(u){var d=u.name.replace(/^a_/,"");return r!=null&&r.has(d)?"g_".concat(d):bs(o,u)});return"    case ".concat(a,": return ").concat(l,"; // ").concat(s)}).join(`
`);return`
float querySDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(t,`
    default: return length(uv) - size;
  }
}
`)}function Ba(r){return ys(r)}function Nn(r){return oe(new Map(r.flatMap(function(n){return n.uniforms}).map(function(n){return[n.name,n]})).values())}function $d(r,n){if(r.length===0)return`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  context.sdf = length(uv) - size;
  context.inradiusFactor = 1.0;
}
`;var t=function(c){return br(c,"uv","size")},e=function(c){var h,g;return(h=c.inradiusFactorGLSL)!==null&&h!==void 0?h:Oe((g=c.inradiusFactor)!==null&&g!==void 0?g:1)};if(r.length===1){var a=r[0];return`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  context.sdf = `.concat(t(a),`;
  context.inradiusFactor = `).concat(e(a),`;
}
`)}var i=r.map(function(d,c){return"    case ".concat(c,": // ").concat(d.name,`
      context.sdf = `).concat(t(d),`;
      context.inradiusFactor = `).concat(e(d),`;
      break;`)}).join(`
`),s=r[0],o="",l="shapeId";if(n&&n.length>1){var u=n.map(function(d,c){return"    case ".concat(d,": return ").concat(c,"; // ").concat(r[c].name)}).join(`
`);o=`
int globalToLocalShapeId(int globalId) {
  switch (globalId) {
`.concat(u,`
    default: return 0;
  }
}
`),l="globalToLocalShapeId(shapeId)"}return"".concat(o,`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  switch (`).concat(l,`) {
`).concat(i,`
    default:
      context.sdf = `).concat(t(s),`;
      context.inradiusFactor = `).concat(e(s),`;
  }
}
`)}var Rn={right:0,left:1,above:2,below:3,over:4},Fn=5,Li=3,xs=`
float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
float nodeRadiusGraphSpace = nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
float nodeRadiusNDC = nodeRadiusGraphSpace * matrixScaleX;
float nodeRadiusPixels = nodeRadiusNDC * u_resolution.x / 2.0;
`,_s=`
mat2 rotate2D(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, -s, s, c);
}
`,Ts=`
vec2 getLabelDirection(float positionMode) {
  if (positionMode < 0.5) return vec2(1.0, 0.0);   // Right
  if (positionMode < 1.5) return vec2(-1.0, 0.0);  // Left
  if (positionMode < 2.5) return vec2(0.0, -1.0);  // Above
  if (positionMode < 3.5) return vec2(0.0, 1.0);   // Below
  return vec2(0.0);                                 // Over (centered)
}
`,Vd=`
float sdfBox(vec2 p, vec2 halfSize) {
  vec2 d = abs(p) - halfSize;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
`,qd=`
float sdfRotatedBox(vec2 p, vec2 halfSize, float angle) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfBox(rotatedP, halfSize);
}
`,Xd=`
float sdfRoundedBox(vec2 p, vec2 halfSize, float radius) {
  vec2 d = abs(p) - halfSize + radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}
`,Yd=`
float sdfRoundedRotatedBox(vec2 p, vec2 halfSize, float angle, float radius) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfRoundedBox(rotatedP, halfSize, radius);
}
`,Ss=`
vec2 labelBoxCenter(float positionMode, float labelStart, vec2 halfSize, float textHalfY) {
  if (positionMode < 0.5) return vec2(labelStart + halfSize.x, 0.0);    // right
  if (positionMode < 1.5) return vec2(-(labelStart + halfSize.x), 0.0); // left
  if (positionMode < 2.5) return vec2(0.0, -(labelStart + textHalfY));  // above
  if (positionMode < 3.5) return vec2(0.0, labelStart + textHalfY);     // below
  return vec2(0.0);                                                     // over
}
`,Oa=2,At=`
vec4 readNodeData(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(Oa,`;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),Vt=`
vec4 readNodeFlags(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(Oa,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),Kd=`
vec4 readNodeColor(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(Oa,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  vec4 texel = texelFetch(nodeDataTexture, coord, 0);
  float r = floor(texel.b / 65536.0);
  float g = floor(mod(texel.b, 65536.0) / 256.0);
  float b = mod(texel.b, 256.0);
  return vec4(r / 255.0, g / 255.0, b / 255.0, texel.a);
}
`),gn=`
vec4 readFrameTexel(sampler2D frameTexture, int frameTextureWidth, int index) {
  ivec2 coord = ivec2(index % frameTextureWidth, index / frameTextureWidth);
  return texelFetch(frameTexture, coord, 0);
}
`;function Zd(r,n){var t=function(s){return br(s,"uv","size")};if(r.length===1)return{code:Pi(t(r[0])),multiShape:!1};var e=r.map(function(i,s){return"    case ".concat(n?n[s]:s,": return ").concat(t(i),";")}).join(`
`),a=`
float queryShapeSDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(e,`
    default: return `).concat(t(r[0]),`;
  }
}
int g_shapeId;
`).concat(Pi("queryShapeSDF(g_shapeId, uv, size)"),`
`);return{code:a,multiShape:!0}}function Pi(r){return`
float findEdgeDistance(vec2 direction, float size) {
  float lo = 0.0, hi = 2.0;
  for (int i = 0; i < 8; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 uv = direction * mid;
    if (`.concat(r,` < 0.0) lo = mid; else hi = mid;
  }
  return (lo + hi) * 0.5;
}
`)}function Qd(r,n){for(;!{}.hasOwnProperty.call(r,n)&&(r=on(r))!==null;);return r}function ga(){return ga=typeof Reflect<"u"&&Reflect.get?Reflect.get.bind():function(r,n,t){var e=Qd(r,n);if(e){var a=Object.getOwnPropertyDescriptor(e,n);return a.get?a.get.call(arguments.length<3?r:t):a.value}},ga.apply(null,arguments)}function qe(r,n,t,e){var a=ga(on(r.prototype),n,t);return typeof a=="function"?function(i){return a.apply(t,i)}:a}var Jd=1024,ec=1.5,Es=-1,Ua=(function(){function r(n,t){var e=arguments.length>2&&arguments[2]!==void 0?arguments[2]:Jd;Te(this,r),F(this,"texture",null),F(this,"dirty",!1),F(this,"dirtyRangeStart",1/0),F(this,"dirtyRangeEnd",-1),F(this,"indexMap",new Map),F(this,"freeIndices",[]),F(this,"nextIndex",0),this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.TEXELS_PER_ITEM=t,this.capacity=this.roundUpToPowerOfTwo(e);var a=this.computeTextureDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.data=new Float32Array(this.textureWidth*this.textureHeight*4),this.createTexture()}return Se(r,[{key:"computeTextureDimensions",value:function(t){var e=t*this.TEXELS_PER_ITEM,a=Math.min(e,this.maxTextureSize),i=Math.ceil(e/a);return{width:a,height:i}}},{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"createTexture",value:function(){var t=this.gl;this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,t.RGBA32F,this.textureWidth,this.textureHeight,0,t.RGBA,t.FLOAT,this.data),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.bindTexture(t.TEXTURE_2D,null)}},{key:"resize",value:function(t){if(!(t<=this.capacity)){var e=this.roundUpToPowerOfTwo(Math.ceil(t*ec)),a=this.gl,i=this.computeTextureDimensions(e),s=new Float32Array(i.width*i.height*4);s.set(this.data),this.texture&&a.deleteTexture(this.texture),this.data=s,this.capacity=e,this.textureWidth=i.width,this.textureHeight=i.height,this.createTexture(),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.nextIndex}}},{key:"allocate",value:function(t){var e=this.indexMap.get(t);if(e!==void 0)return e;var a;return this.freeIndices.length>0?a=this.freeIndices.pop():(a=this.nextIndex++,a>=this.capacity&&this.resize(a+1)),this.indexMap.set(t,a),a}},{key:"free",value:function(t){var e=this.indexMap.get(t);if(e!==void 0){this.indexMap.delete(t),this.freeIndices.push(e);for(var a=e*this.TEXELS_PER_ITEM*4,i=0;i<this.TEXELS_PER_ITEM*4;i++)this.data[a+i]=0;this.markDirty(e)}}},{key:"getIndex",value:function(t){var e;return(e=this.indexMap.get(t))!==null&&e!==void 0?e:-1}},{key:"has",value:function(t){return this.indexMap.has(t)}},{key:"markDirty",value:function(t){this.dirty=!0,this.dirtyRangeStart=Math.min(this.dirtyRangeStart,t),this.dirtyRangeEnd=Math.max(this.dirtyRangeEnd,t+1)}},{key:"upload",value:function(){if(!(!this.dirty||!this.texture)){var t=this.gl,e=this.textureWidth;t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture);var a=this.dirtyRangeStart*this.TEXELS_PER_ITEM,i=Math.min(this.dirtyRangeEnd*this.TEXELS_PER_ITEM,this.capacity*this.TEXELS_PER_ITEM);if(a<i)for(var s=Math.floor(a/e),o=Math.floor((i-1)/e),l=s;l<=o;l++){var u=l*e,d=Math.min(u+e,this.capacity*this.TEXELS_PER_ITEM),c=Math.max(a,u),h=Math.min(i,d);if(c<h){var g=c-u,v=h-c,_=this.data.subarray(c*4,h*4);t.texSubImage2D(t.TEXTURE_2D,0,g,l,v,1,t.RGBA,t.FLOAT,_)}}t.bindTexture(t.TEXTURE_2D,null),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getCapacity",value:function(){return this.capacity}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"getTexelsPerItem",value:function(){return this.TEXELS_PER_ITEM}},{key:"getCount",value:function(){return this.indexMap.size}},{key:"getHighWaterMark",value:function(){return this.nextIndex}},{key:"isDirty",value:function(){return this.dirty}},{key:"clear",value:function(){this.indexMap.clear(),this.freeIndices=[],this.nextIndex=0,this.data.fill(0),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.capacity}},{key:"restore",value:function(){this.createTexture(),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}},{key:"kill",value:function(){this.texture&&(this.gl.deleteTexture(this.texture),this.texture=null),this.indexMap.clear(),this.freeIndices=[]}}])})();function ct(r){var n={},t={},e=0,a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");d in n||(n[d]=e,t[d]=u,e+=u.size)}}catch(c){o.e(c)}finally{o.f()}}}catch(c){a.e(c)}finally{a.f()}return{floatsPerItem:e,texelsPerItem:Math.max(1,Math.ceil(e/4)),offsets:n,specs:t}}var yr=(function(r){function n(t,e,a){var i;return Te(this,n),i=Xe(this,n,[t,e.texelsPerItem,a]),i.floatsPerItem=e.floatsPerItem,i}return Ye(n,r),Se(n,[{key:"updateAllAttributes",value:function(e,a){var i=this.indexMap.get(e);i===void 0&&(i=this.allocate(e));for(var s=i*this.TEXELS_PER_ITEM*4,o=Math.min(a.length,this.floatsPerItem),l=0;l<o;l++)this.data[s+l]=a[l];this.markDirty(i)}},{key:"updateAllAttributesAtRow",value:function(e,a){e>=this.capacity&&this.resize(e+1);for(var i=e*this.TEXELS_PER_ITEM*4,s=Math.min(a.length,this.floatsPerItem),o=0;o<s;o++)this.data[i+o]=a[o];this.markDirty(e)}}])})(Ua);function xr(r,n,t){for(var e=[],a=new Set,i=0;i<r.length;i++){var s=r[i],o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");if(!a.has(d)){a.add(d);var c=n.offsets[d];if(c!==void 0){var h=t?.get(i);e.push({sourceKey:u.source||d,packedOffset:c,size:u.size,isColor:u.size===4&&!!u.normalized,defaultNum:typeof u.defaultValue=="number"?u.defaultValue:u.defaultValue===!0?1:0,defaultColor:typeof u.defaultValue=="string"?u.defaultValue:"",sourceIndex:i,hasLifecycleHook:!!(h!=null&&h.getAttributeData)})}}}}catch(g){o.e(g)}finally{o.f()}}return e}function _r(r,n,t,e,a,i){t.fill(0);for(var s=0,o=r.length;s<o;s++){var l=r[s],u=l.packedOffset,d=void 0;if(l.hasLifecycleHook){var c=a.get(l.sourceIndex-i);d=c.getAttributeData(n,l.sourceKey),d===null&&(d=n[l.sourceKey])}else d=n[l.sourceKey];if(l.isColor){var h=typeof d=="string"?d:l.defaultColor||e,g=Ht(h),v=ze(g,4),_=v[0],b=v[1],f=v[2],y=v[3];t[u]=_/255,t[u+1]=b/255,t[u+2]=f/255,t[u+3]=y/255}else if(l.size===1)t[u]=typeof d=="number"?d:typeof d=="boolean"?d?1:0:l.defaultNum;else{var m=Array.isArray(d)?d:null;if(m)for(var p=0;p<l.size;p++){var x;t[u+p]=(x=m[p])!==null&&x!==void 0?x:0}}}}var Vn=["r","g","b","a"];function sn(r,n){var t=r.offsets,e=r.specs,a=r.texelsPerItem,i=r.floatsPerItem,s=Object.keys(t);if(s.length===0||i===0)return{fetchCode:"",varyingAssignments:""};var o=n.varPrefix,l=n.baseTexelExpr,u=n.textureWidthUniform,d=n.textureSamplerUniform,c=n.outputPrefix,h=c===void 0?"v_":c,g=[];g.push("  int ".concat(o,"BaseTexel = ").concat(l,";")),g.push("");for(var v=0;v<a;v++)g.push("  ivec2 ".concat(o,"Coord").concat(v," = ivec2((").concat(o,"BaseTexel + ").concat(v,") % ").concat(u,", (").concat(o,"BaseTexel + ").concat(v,") / ").concat(u,");")),g.push("  vec4 ".concat(o,"Texel").concat(v," = texelFetch(").concat(d,", ").concat(o,"Coord").concat(v,", 0);"));g.push("");for(var _=[],b=function(){var p=y[f],x=e[p],T=t[p],E=Math.floor(T/4),A=T%4,C="".concat(o,"Texel").concat(E),R="".concat(o,"Texel").concat(E+1),z="".concat(o,"Fetched_").concat(p);if(x.size===1)g.push("  float ".concat(z," = ").concat(C,".").concat(Vn[A],";"));else if(x.size===4&&A===0)g.push("  vec4 ".concat(z," = ").concat(C,";"));else{var k=A+x.size;if(k<=4){var S="vec".concat(x.size),N=Vn.slice(A,k).join("");g.push("  ".concat(S," ").concat(z," = ").concat(C,".").concat(N,";"))}else{var M=x.size===4?"vec4":"vec".concat(x.size),I=Vn.slice(A).map(function(L){return"".concat(C,".").concat(L)}),w=Vn.slice(0,k-4).map(function(L){return"".concat(R,".").concat(L)}),P=[].concat(oe(I),oe(w)).join(", ");g.push("  ".concat(M," ").concat(z," = ").concat(M,"(").concat(P,");"))}}_.push("  ".concat(h).concat(p," = ").concat(z,";"))},f=0,y=s;f<y.length;f++)b();return{fetchCode:g.join(`
`),varyingAssignments:_.join(`
`)}}function ja(r,n,t){if(!(!n||t.type==="sampler2D"))switch(t.type){case"float":r.uniform1f(n,t.value);break;case"int":case"bool":r.uniform1i(n,t.value);break;case"vec2":r.uniform2fv(n,t.value);break;case"vec3":r.uniform3fv(n,t.value);break;case"vec4":r.uniform4fv(n,t.value);break;case"mat3":r.uniformMatrix3fv(n,!1,t.value);break;case"mat4":r.uniformMatrix4fv(n,!1,t.value);break}}var tc=F(F(F(F(F(F(F(F({},WebGL2RenderingContext.BOOL,1),WebGL2RenderingContext.BYTE,1),WebGL2RenderingContext.UNSIGNED_BYTE,1),WebGL2RenderingContext.SHORT,2),WebGL2RenderingContext.UNSIGNED_SHORT,2),WebGL2RenderingContext.INT,4),WebGL2RenderingContext.UNSIGNED_INT,4),WebGL2RenderingContext.FLOAT,4);function qn(r){var n=r.match(/^(#version[^\n]*\n)/);return n?n[1]+`#define PICKING_MODE
`+r.slice(n[1].length):`#define PICKING_MODE
`+r}var Ft=(function(){function r(n,t,e){Te(this,r),F(this,"floats",new Float32Array),F(this,"ints",new Uint32Array),F(this,"constantArray",new Float32Array),F(this,"capacity",0),F(this,"verticesCount",0),F(this,"bufferGeneration",0),F(this,"uploadedGeneration",new Map),F(this,"constantBufferGeneration",0),F(this,"uploadedConstantGeneration",new Map),F(this,"renderOffset",0),F(this,"renderCount",-1),F(this,"debugStats",{drawCalls:0,verticesDrawn:0,bufferUploadBytes:0}),F(this,"shadersLogged",!1),F(this,"pickProgram",null);var a=this.getDefinition();if(this.VERTICES=a.VERTICES,this.VERTEX_SHADER_SOURCE=a.VERTEX_SHADER_SOURCE,this.FRAGMENT_SHADER_SOURCE=a.FRAGMENT_SHADER_SOURCE,this.UNIFORMS=a.UNIFORMS,this.ATTRIBUTES=a.ATTRIBUTES,this.METHOD=a.METHOD,this.CONSTANT_ATTRIBUTES="CONSTANT_ATTRIBUTES"in a?a.CONSTANT_ATTRIBUTES:[],this.CONSTANT_DATA="CONSTANT_DATA"in a?a.CONSTANT_DATA:[],this.isInstanced="CONSTANT_ATTRIBUTES"in a,this.ATTRIBUTES_ITEMS_COUNT=Wr(this.ATTRIBUTES),this.STRIDE=this.VERTICES*this.ATTRIBUTES_ITEMS_COUNT,this.renderer=e,this.normalProgram=this.getProgramInfo("normal",n,a.VERTEX_SHADER_SOURCE,a.FRAGMENT_SHADER_SOURCE,null),this.pickProgram=this.getProgramInfo("pick",n,qn(a.VERTEX_SHADER_SOURCE),qn(a.FRAGMENT_SHADER_SOURCE),null),this.isInstanced){var i=Wr(this.CONSTANT_ATTRIBUTES);if(this.CONSTANT_DATA.length!==this.VERTICES)throw new Error("Program: error while getting constant data (expected ".concat(this.VERTICES," items, received ").concat(this.CONSTANT_DATA.length," instead)"));this.constantArray=new Float32Array(this.CONSTANT_DATA.length*i);for(var s=0;s<this.CONSTANT_DATA.length;s++){var o=this.CONSTANT_DATA[s];if(o.length!==i)throw new Error("Program: error while getting constant data (one vector has ".concat(o.length," items instead of ").concat(i,")"));for(var l=0;l<o.length;l++)this.constantArray[s*i+l]=o[l]}this.STRIDE=this.ATTRIBUTES_ITEMS_COUNT}}return Se(r,[{key:"kill",value:function(){ki(this.normalProgram),this.pickProgram&&ki(this.pickProgram)}},{key:"resetDebugStats",value:function(){this.debugStats.drawCalls=0,this.debugStats.verticesDrawn=0,this.debugStats.bufferUploadBytes=0}},{key:"getProgramInfo",value:function(t,e,a,i,s){var o=e.createBuffer();if(o===null)throw new Error("Program: error while creating the WebGL buffer.");var l=za(e,a),u=Ma(e,i),d=Wa(e,[l,u]),c={};this.UNIFORMS.forEach(function(v){var _=e.getUniformLocation(d,v);_&&(c[v]=_)});var h={};this.ATTRIBUTES.forEach(function(v){h[v.name]=e.getAttribLocation(d,v.name)});var g;if(this.isInstanced&&(this.CONSTANT_ATTRIBUTES.forEach(function(v){h[v.name]=e.getAttribLocation(d,v.name)}),g=e.createBuffer(),g===null))throw new Error("Program: error while creating the WebGL constant buffer.");return{name:t,program:d,gl:e,frameBuffer:s,buffer:o,constantBuffer:g||{},uniformLocations:c,attributeLocations:h,isPicking:t==="pick",vertexShader:l,fragmentShader:u}}},{key:"bindProgram",value:function(t){var e=this,a=0,i=t.gl,s=t.buffer;if(this.isInstanced){if(i.bindBuffer(i.ARRAY_BUFFER,t.constantBuffer),a=0,this.CONSTANT_ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!1)}),this.uploadedConstantGeneration.get(t.constantBuffer)!==this.constantBufferGeneration){var l;i.bufferData(i.ARRAY_BUFFER,this.constantArray,i.STATIC_DRAW),this.uploadedConstantGeneration.set(t.constantBuffer,this.constantBufferGeneration),(l=this.renderer)!==null&&l!==void 0&&l.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.constantArray.byteLength)}if(i.bindBuffer(i.ARRAY_BUFFER,t.buffer),a=this.renderOffset*this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!0)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var u;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(u=this.renderer)!==null&&u!==void 0&&u.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}}else if(i.bindBuffer(i.ARRAY_BUFFER,s),a=0,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var o;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(o=this.renderer)!==null&&o!==void 0&&o.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}i.bindBuffer(i.ARRAY_BUFFER,null)}},{key:"unbindProgram",value:function(t){var e=this;this.isInstanced?(this.CONSTANT_ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!1)}),this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!0)})):this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t)})}},{key:"bindAttribute",value:function(t,e,a,i){var s=tc[t.type];if(typeof s!="number")throw new Error('Program.bind: yet unsupported attribute type "'.concat(t.type,'"'));var o=e.attributeLocations[t.name],l=e.gl;if(o!==-1){l.enableVertexAttribArray(o);var u=this.isInstanced?(i?this.ATTRIBUTES_ITEMS_COUNT:Wr(this.CONSTANT_ATTRIBUTES))*Float32Array.BYTES_PER_ELEMENT:this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT;l.vertexAttribPointer(o,t.size,t.type,t.normalized||!1,u,a),this.isInstanced&&i&&l.vertexAttribDivisor(o,1)}return t.size*s}},{key:"unbindAttribute",value:function(t,e,a){var i=e.attributeLocations[t.name],s=e.gl;i!==-1&&(s.disableVertexAttribArray(i),this.isInstanced&&a&&s.vertexAttribDivisor(i,0))}},{key:"reallocate",value:function(t){t!==this.capacity&&(this.capacity=t,this.verticesCount=this.VERTICES*t,this.floats=new Float32Array(this.isInstanced?this.capacity*this.ATTRIBUTES_ITEMS_COUNT:this.verticesCount*this.ATTRIBUTES_ITEMS_COUNT),this.ints=new Uint32Array(this.floats.buffer),this.invalidateBuffers())}},{key:"invalidateBuffers",value:function(){this.bufferGeneration++,this.constantBufferGeneration++}},{key:"hasNothingToRender",value:function(){return this.verticesCount===0}},{key:"setTypedUniform",value:function(t,e){var a;ja(e.gl,(a=e.uniformLocations[t.name])!==null&&a!==void 0?a:null,t)}},{key:"renderProgram",value:function(t,e){var a=e.gl,i=e.program,s=e.isPicking;s?a.disable(a.BLEND):a.enable(a.BLEND),a.useProgram(i),this.setUniforms(t,e),this.drawWebGL(this.METHOD,e)}},{key:"render",value:function(t,e,a){var i;if(!this.shadersLogged&&(i=this.renderer)!==null&&i!==void 0&&i.getSetting("DEBUG_logShaders")&&(this.shadersLogged=!0,console.log("[sigma] DEBUG_logShaders: ".concat(this.constructor.name),{normal:{vertexShaderSource:this.VERTEX_SHADER_SOURCE,fragmentShaderSource:this.FRAGMENT_SHADER_SOURCE},pick:{vertexShaderSource:qn(this.VERTEX_SHADER_SOURCE),fragmentShaderSource:qn(this.FRAGMENT_SHADER_SOURCE)}})),!this.hasNothingToRender()){this.renderOffset=e??0,this.renderCount=a??-1;var s=this.normalProgram.gl;if(s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio),this.bindProgram(this.normalProgram),this.renderProgram(t,this.normalProgram),this.unbindProgram(this.normalProgram),this.pickProgram&&t.pickingFrameBuffer){var o=Math.ceil(t.width*t.pixelRatio/t.downSizingRatio),l=Math.ceil(t.height*t.pixelRatio/t.downSizingRatio);s.bindFramebuffer(s.FRAMEBUFFER,t.pickingFrameBuffer),s.viewport(0,0,o,l),this.bindProgram(this.pickProgram),this.renderProgram(t,this.pickProgram),this.unbindProgram(this.pickProgram),s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio)}}}},{key:"drawWebGL",value:function(t,e){var a,i=e.gl,s=this.renderCount>=0?this.renderCount:this.capacity;(a=this.renderer)!==null&&a!==void 0&&a.getSetting("DEBUG_logRenderStats")&&(this.debugStats.drawCalls++,this.debugStats.verticesDrawn+=s*this.VERTICES),this.isInstanced?i.drawArraysInstanced(t,0,this.VERTICES,s):i.drawArrays(t,this.renderOffset*this.VERTICES,s*this.VERTICES)}}])})(),Bt=2,Ha=7,nc={below:0,above:1,left:2,right:3};function rc(){var r=`#version 300 es
precision highp float;

uniform mat3 u_matrix;
uniform vec2 u_resolution;
uniform float u_labelPixelSnapping;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform float u_pixelRatio;
uniform float u_labelMargin;
uniform float u_zoomLabelSizeRatio;

uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_nodeFrameTexture;
uniform int u_nodeFrameTextureWidth;

// Atlas size is fixed at 2048×2048 — matches AttachmentManager.ATLAS_SIZE.
uniform sampler2D u_atlasTexture;
const vec2 u_atlasSize = vec2(2048.0);

// Per-instance
in float a_nodeIndex;           // node-data texture index
in vec4 a_atlasRect;            // x, y, width, height in atlas pixels
in vec2 a_attachmentSize;       // attachment dimensions (CSS px)
in float a_positionMode;        // label position: 0=right 1=left 2=above 3=below 4=over
in float a_attachmentPlacement; // 0=below 1=above 2=left 3=right (relative to label)
in float a_labelWidth;          // label width (CSS px)
in float a_labelHeight;         // label height: font line box (CSS px)
in float a_textHeight;          // actual glyph height (CSS px)
in float a_labelAngle;          // label rotation angle (radians)

// Per-vertex (constant)
in vec2 a_quadCorner;           // [-1,-1], [1,-1], [-1,1], [1,1]

out vec2 v_texCoord;

`.concat(At,`
`).concat(Vt,`
`).concat(gn,`
`).concat(Ss,`
`).concat(_s,`

void main() {
  int nodeIdx = int(a_nodeIndex);

  // Node data: (x, y, size, shapeId).
  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 nodePos = nodeData.xy;
  float nodeSize = nodeData.z;

  // Normalized edge distance from the shared frame texture (the frame-pass ran
  // the SDF search once; we just read the result).
  float edgeDist = readFrameTexel(u_nodeFrameTexture, u_nodeFrameTextureWidth, nodeIdx).r;

  // Per-node label rotation alignment: 0 = viewport, 1 = label turns with camera.
  float labelRotation = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).g;

  vec3 nodeClip = u_matrix * vec3(nodePos, 1.0);

  // Node radius in physical pixels (matches label/background).
  float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
  float nodeRadiusGraphSpace = nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
  float nodeRadiusPixels = nodeRadiusGraphSpace * matrixScaleX * u_resolution.x / 2.0;

  // CSS-px inputs -> physical px, scaled by the zoom-dependent label ratio, so
  // the attachment stays glued to the label box exactly as the label scales.
  float zoomScale = u_zoomLabelSizeRatio;
  vec2 labelHalf = vec2(a_labelWidth, a_labelHeight) * 0.5 * zoomScale * u_pixelRatio;
  vec2 attachHalf = a_attachmentSize * 0.5 * zoomScale * u_pixelRatio;
  float gap = `).concat(Bt.toFixed(1),` * zoomScale * u_pixelRatio;
  float labelMargin = u_labelMargin * zoomScale * u_pixelRatio;

  // Graph-aligned labels add the camera angle so the attachment orbits with the box.
  mat2 labelRotMat = rotate2D(a_labelAngle - labelRotation * u_cameraAngle);

  // Label box center relative to the node center (pre-rotation). The shape-aware
  // edge distance comes from the frame texture, so placement matches the label.
  vec2 boxCenter = vec2(0.0);
  if (a_positionMode < 4.0) {
    float labelStart = nodeRadiusPixels * edgeDist + labelMargin;
    float textHalf = a_textHeight * 0.5 * zoomScale * u_pixelRatio;
    boxCenter = labelBoxCenter(a_positionMode, labelStart, labelHalf, textHalf);
  }

  // Horizontal anchor of below/above attachments tracks the label position, so
  // the attachment hangs from the label edge nearest the node (or is centered
  // when the label itself is node-centered): right->left, left->right, else center.
  float anchorX = 0.0;
  if (a_positionMode < 0.5) anchorX = -labelHalf.x + attachHalf.x;       // right label
  else if (a_positionMode < 1.5) anchorX = labelHalf.x - attachHalf.x;   // left label

  // Attachment center relative to the box (pre-rotation, Y-down). This offset
  // depends only on the box, the gap and the attachment size — never the shape.
  vec2 attachCenter;
  if (a_attachmentPlacement < 0.5) {
    // below
    attachCenter = boxCenter + vec2(anchorX, labelHalf.y + gap + attachHalf.y);
  } else if (a_attachmentPlacement < 1.5) {
    // above
    attachCenter = boxCenter + vec2(anchorX, -(labelHalf.y + gap + attachHalf.y));
  } else if (a_attachmentPlacement < 2.5) {
    // left, top-aligned
    attachCenter = boxCenter + vec2(-(labelHalf.x + gap + attachHalf.x), -labelHalf.y + attachHalf.y);
  } else {
    // right, top-aligned
    attachCenter = boxCenter + vec2(labelHalf.x + gap + attachHalf.x, -labelHalf.y + attachHalf.y);
  }

  // Rotate the whole assembly by the label angle, around the node center.
  vec2 rotatedCenter = labelRotMat * attachCenter;
  vec2 cornerOffset = labelRotMat * (a_quadCorner * attachHalf);

  // Node center in screen px (Y-down).
  vec2 nodeScreen = vec2(
    (nodeClip.x + 1.0) * u_resolution.x,
    (1.0 - nodeClip.y) * u_resolution.y
  ) * 0.5;

  // Snap node center to the pixel grid so label/backdrop/attachment move as one.
  vec2 snapDelta = (round(nodeScreen) - nodeScreen) * u_labelPixelSnapping;

  // Snap the quad's top-left to integer pixels so atlas texels map 1:1.
  vec2 centerScreen = nodeScreen + rotatedCenter + snapDelta;
  vec2 topLeft = centerScreen - attachHalf;
  topLeft = mix(topLeft, round(topLeft), u_labelPixelSnapping);
  centerScreen = topLeft + attachHalf;

  vec2 vertexScreen = centerScreen + cornerOffset;
  gl_Position = vec4(
    vertexScreen.x * 2.0 / u_resolution.x - 1.0,
    1.0 - vertexScreen.y * 2.0 / u_resolution.y,
    0.0, 1.0
  );

  vec2 texOrigin = a_atlasRect.xy / u_atlasSize;
  vec2 texSize = a_atlasRect.zw / u_atlasSize;
  vec2 uv = (a_quadCorner + 1.0) / 2.0;
  v_texCoord = texOrigin + uv * texSize;
}
`);return r}var ac=`#version 300 es
precision highp float;

uniform sampler2D u_atlasTexture;

in vec2 v_texCoord;

layout(location = 0) out vec4 fragColor;
#ifdef PICKING_MODE
layout(location = 1) out vec4 pickColor;
#endif

void main() {
  // Canvas textures are premultiplied; output directly for (ONE, 1-SRC_ALPHA) blending
  vec4 color = texture(u_atlasTexture, v_texCoord);
  if (color.a < 0.01) discard;
  fragColor = color;
#ifdef PICKING_MODE
  pickColor = vec4(0.0); // Attachments are not pickable
#endif
}
`;function ic(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:Fn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=rc(),c=ac,h=(function(g){function v(){var _;Te(this,v);for(var b=arguments.length,f=new Array(b),y=0;y<b;y++)f[y]=arguments[y];return _=Xe(this,v,[].concat(f)),F(_,"totalCount",0),F(_,"bufferCapacity",0),_}return Ye(v,g),Se(v,[{key:"getDefinition",value:function(){var b=WebGL2RenderingContext,f=b.FLOAT,y=b.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:c,METHOD:y,UNIFORMS:["u_matrix","u_resolution","u_labelPixelSnapping","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_atlasTexture"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:f},{name:"a_atlasRect",size:4,type:f},{name:"a_attachmentSize",size:2,type:f},{name:"a_positionMode",size:1,type:f},{name:"a_attachmentPlacement",size:1,type:f},{name:"a_labelWidth",size:1,type:f},{name:"a_labelHeight",size:1,type:f},{name:"a_textHeight",size:1,type:f},{name:"a_labelAngle",size:1,type:f}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:f}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processAttachment",value:function(b,f){var y=this.floats,m=b*this.STRIDE;y[m++]=f.nodeIndex,y[m++]=f.atlasX,y[m++]=f.atlasY,y[m++]=f.atlasW,y[m++]=f.atlasH,y[m++]=f.attachWidth,y[m++]=f.attachHeight,y[m++]=f.positionMode,y[m++]=f.attachmentPlacement,y[m++]=f.labelWidth,y[m++]=f.labelHeight,y[m++]=f.textHeight,y[m++]=f.labelAngle}},{key:"setUniforms",value:function(b,f){var y=f.gl,m=f.uniformLocations;y.uniformMatrix3fv(m.u_matrix,!1,b.matrix),y.uniform2f(m.u_resolution,b.width*b.pixelRatio,b.height*b.pixelRatio),y.uniform1f(m.u_labelPixelSnapping,b.labelPixelSnapping),y.uniform1f(m.u_sizeRatio,b.sizeRatio),y.uniform1f(m.u_correctionRatio,b.correctionRatio),y.uniform1f(m.u_cameraAngle,b.cameraAngle),y.uniform1f(m.u_pixelRatio,b.pixelRatio),y.uniform1f(m.u_labelMargin,v.labelMargin),y.uniform1f(m.u_zoomLabelSizeRatio,1/u(b.zoomRatio)),y.uniform1i(m.u_nodeDataTexture,b.nodeDataTextureUnit),y.uniform1i(m.u_nodeDataTextureWidth,b.nodeDataTextureWidth),y.uniform1i(m.u_nodeFrameTexture,b.nodeFrameTextureUnit),y.uniform1i(m.u_nodeFrameTextureWidth,b.nodeFrameTextureWidth),y.uniform1i(m.u_atlasTexture,Ha)}},{key:"reallocateAttachments",value:function(b){this.totalCount=b,b>this.bufferCapacity&&(this.bufferCapacity=Math.max(b,Math.ceil(this.bufferCapacity*1.5)||10),qe(v,"reallocate",this)([this.bufferCapacity]))}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(b,f){var y=f.gl;this.totalCount!==0&&y.drawArraysInstanced(b,0,this.VERTICES,this.totalCount)}}])})(Ft);return F(h,"labelMargin",l),new h(r,n,t)}var Pt=5;function Tr(r,n){return[].concat(oe(n),oe(r.map(function(t){var e;return{attributes:(e=t.attributes)!==null&&e!==void 0?e:[]}})))}function pn(r,n){var t=ct(Tr(r,n)),e=new Set(r.flatMap(function(u){var d;return(d=u.attributes)!==null&&d!==void 0?d:[]}).map(function(u){return u.name.replace(/^a_/,"")})),a={},i={},s=$(e),o;try{for(s.s();!(o=s.n()).done;){var l=o.value;a[l]=t.offsets[l],i[l]=t.specs[l]}}catch(u){s.e(u)}finally{s.f()}return K(K({},t),{},{offsets:a,specs:i})}function oc(r,n){var t=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pickingPadding","u_nodeDataTexture","u_layerAttributeTexture"]),e=new Set,a=r.flatMap(function(g){return g.uniforms}).filter(function(g){return t.has(g.name)||e.has(g.name)?!1:(e.add(g.name),!0)}).map(function(g){return"uniform ".concat(g.type," ").concat(g.name,";")}).join(`
`),i=n.flatMap(function(g){return g.uniforms}).filter(function(g){return t.has(g.name)||e.has(g.name)?!1:(e.add(g.name),!0)}).map(function(g){return"uniform ".concat(g.type," ").concat(g.name,";")}).join(`
`),s=Tr(r,n),o=new Set,l=s.flatMap(function(g){return g.attributes}).filter(function(g){var v=g.name.replace(/^a_/,"");return o.has(v)?!1:(o.add(v),!0)}).map(function(g){var v=g.name.replace(/^a_/,""),_=g.size===1?"float":"vec".concat(g.size);return"out ".concat(_," v_").concat(v,";")}).join(`
`),u=sn(ct(s),{varPrefix:"layer",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),d=u.fetchCode,c=u.varyingAssignments,h=`#version 300 es

// Standard node attributes (per instance) - minimal buffer usage
in float a_nodeIndex;  // Index into node data texture AND layer attribute texture
in vec4 a_id;          // Node ID for picking
in float a_opacity;    // Node opacity, applied once to the final fragment

// Constant attributes (per vertex, same for all instances)
in vec2 a_quadCorner;  // (-1,-1), (1,-1), (1,1), (-1,1) for quad corners

// Standard uniforms
uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
#ifdef PICKING_MODE
uniform float u_pickingPadding;
#endif
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;

// Layer attribute texture uniforms
uniform sampler2D u_layerAttributeTexture;
uniform int u_layerAttributeTextureWidth;
uniform int u_layerAttributeTexelsPerNode;

`.concat(a,`
`).concat(i,`

// Standard varyings
out vec2 v_uv;                    // Normalized coordinates [-1, 1]
out vec4 v_id;
out float v_opacity;
out float v_antialiasingWidth;    // Width for antialiasing in UV space
out float v_pixelSize;            // Node size in pixels (for pixel-mode borders)
out float v_pixelToUV;            // Conversion factor: multiply by this to convert screen pixels to UV units
out float v_shapeId;              // Shape ID for multi-shape programs

// Layer varyings
`).concat(l,`

// Node-data fetch helpers (geometry texel + rotation-flags texel)
`).concat(At,`
`).concat(Vt,`

void main() {
  // Fetch node geometry: vec4(x, y, size, shapeId).
  int nodeIdx = int(a_nodeIndex);

  // Hidden nodes are flagged with a negative row by NodeProgram.process(). Push
  // the whole quad outside the clip volume: every vertex lands at the same
  // out-of-range position, so the primitive is fully clipped and rasterizes
  // nothing — neither to the frame buffer nor to the picking buffer.
  if (nodeIdx < 0) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    v_id = vec4(0.0);
    return;
  }

  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 a_position = nodeData.xy;
  float a_size = nodeData.z;
  v_shapeId = nodeData.w;  // Pass shape ID to fragment shader

  // Per-node rotation alignment: 0 = viewport (screen-upright), 1 = graph.
  float nodeRotation = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).r;

`).concat(d,`

  // Calculate the actual size in pixels
  float size = a_size * u_correctionRatio / u_sizeRatio * 2.0;

  // In PICKING_MODE, inflate the quad by nodePickingPadding pixels on each side
  #ifdef PICKING_MODE
    float paddedSize = size + u_pickingPadding * u_correctionRatio;
    vec2 offset = a_quadCorner * paddedSize;
  #else
    vec2 offset = a_quadCorner * size;
  #endif
  // Counter-rotate the quad offset so viewport-aligned nodes stay upright as the
  // camera turns. Graph-aligned nodes (nodeRotation=1) skip it and turn with the
  // camera. The angle scales by (1 - nodeRotation) so both fall out of one path.
  {
    float ca = u_cameraAngle * (1.0 - nodeRotation);
    float c = cos(ca);
    float s = sin(ca);
    offset = mat2(c, s, -s, c) * offset;
  }
  vec2 position = a_position + offset;

  gl_Position = vec4(
    (u_matrix * vec3(position, 1)).xy,
    0,
    1
  );

  // In PICKING_MODE, UV is scaled beyond [-1, 1] to match the inflated quad
  #ifdef PICKING_MODE
    v_uv = a_quadCorner * (paddedSize / size);
  #else
    v_uv = a_quadCorner;
  #endif

  // Pass ID to fragment shader
  v_id = a_id;
  v_opacity = a_opacity;

  // Pass pixel size for layers that need pixel-mode calculations
  // Multiply by 2 because 'size' is half-width (offset from center), not full diameter
  v_pixelSize = size * 2.0;

  // Conversion factor from screen pixels to UV units
  // Same derivation as v_antialiasingWidth which represents ~1 pixel in UV space
  // P pixels in UV space = P * u_correctionRatio / size
  v_pixelToUV = u_correctionRatio / size;

  // We use an antialiasing width of 1px (so v_pixelToUV)
  v_antialiasingWidth = v_pixelToUV;

  // Pass layer attributes to fragment shader (fetched from texture)
`).concat(c,`
}
`);return h}function sc(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:!0,a=n.map(function(v,_){var b="layer_".concat(v.name),f=[].concat(oe(v.attributes.map(function(y){return"v_".concat(y.name.replace(/^a_/,""))})),oe(v.uniforms.map(function(y){return y.name}))).join(", ");return"  // Layer ".concat(_+1,": ").concat(v.name,`
  color = blendOver(color, `).concat(b,"(").concat(f,"));")}).join(`

`),i=new Set(["u_correctionRatio"]),s=new Set,o=r.flatMap(function(v){return v.uniforms}).filter(function(v){return i.has(v.name)||s.has(v.name)?!1:(s.add(v.name),!0)}).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),l=n.flatMap(function(v){return v.uniforms}).filter(function(v){return i.has(v.name)||s.has(v.name)?!1:(s.add(v.name),!0)}).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),u=new Set,d=Tr(r,n).flatMap(function(v){return v.attributes}).filter(function(v){var _=v.name.replace(/^a_/,"");return u.has(_)?!1:(u.add(_),!0)}).map(function(v){var _=v.name.replace(/^a_/,""),b=v.size===1?"float":"vec".concat(v.size);return"in ".concat(b," v_").concat(_,";")}).join(`
`),c=Ba(r),h=$d(r,t),g=`#version 300 es
precision highp float;

// Standard varyings
in vec2 v_uv;
in vec4 v_id;
in float v_opacity;
in float v_antialiasingWidth;
in float v_pixelSize;
in float v_pixelToUV;
in float v_shapeId;  // Shape ID for multi-shape programs

// Standard uniforms (needed for some layer calculations like pixel-mode borders)
uniform float u_correctionRatio;
#ifdef PICKING_MODE
uniform float u_pickingPadding;
#endif

// Shape uniforms
`.concat(o,`

// Layer uniforms
`).concat(l,`

// Layer varyings
`).concat(d,`

// Fragment output (single target - picking handled via separate pass)
out vec4 fragColor;

// LayerContext struct - provides rendering context to all layers
struct LayerContext {
  float sdf;             // Signed distance from shape boundary (negative inside)
  vec2 uv;               // UV coordinates [-1, 1], center at (0,0)
  float shapeSize;       // Effective shape size (~diameter) in UV space (1.0 - aaWidth)
  float shapeHalfSize;   // Effective shape half size (~radius) in UV space
  float pixelSize;       // Node full size (~diameter) in screen pixels
  float aaWidth;         // Anti-aliasing width for smooth transitions
  float correctionRatio; // Scaling factor for consistent rendering across zoom levels
  float pixelToUV;       // Conversion factor: multiply screen pixels by this to get UV units
  float inradiusFactor;  // Ratio of inradius to circumradius (shape depth factor)
};

LayerContext context;  // Global instance, populated before layer calls

// Alpha "over" compositing for layer blending
vec4 blendOver(vec4 bg, vec4 fg) {
  float a = fg.a;
  return vec4(mix(bg.rgb, fg.rgb, a), bg.a + a * (1.0 - bg.a));
}

// SDF shape functions
`).concat(c,`

// Shape selector function (sets context.sdf and context.inradiusFactor)
`).concat(h,`

// Layer functions
`).concat(n.map(function(v){return v.glsl}).join(`

`),`

void main() {
  // 1. Setup LayerContext (available to all layer functions)
  context.shapeSize = 1.0 - v_antialiasingWidth;
  context.shapeHalfSize = context.shapeSize * 0.5;
  context.pixelSize = v_pixelSize;
  context.uv = v_uv;
  context.aaWidth = v_antialiasingWidth;
  context.correctionRatio = u_correctionRatio;
  context.pixelToUV = v_pixelToUV;

  // Query shape SDF based on shapeId (sets context.sdf and context.inradiusFactor)
  queryNodeSDF(int(v_shapeId), v_uv, context.shapeSize);

  // 2. Early discard for pixels fully outside the shape (with AA margin)
  // In PICKING_MODE, allow extra fragments up to the picking padding distance
  #ifdef PICKING_MODE
    if (context.sdf > u_pickingPadding * v_pixelToUV + context.aaWidth) discard;
  #else
    if (context.sdf > context.aaWidth) discard;
  #endif

  // 3. Apply layers sequentially with "over" compositing
  vec4 color = vec4(0.0);

`).concat(a,`

  #ifdef PICKING_MODE
    // Picking pass: output node ID for pixels within the picking area.
    if (context.sdf > u_pickingPadding * v_pixelToUV) discard;
    fragColor = v_id;
  #else
`).concat(e?`    // Visual pass: apply antialiasing at shape boundary, node opacity once
    // smoothstep provides smooth transition from opaque to transparent
    float alpha = smoothstep(context.aaWidth, -context.aaWidth, context.sdf) * v_opacity;`:`    // Visual pass: hard-edged (no anti-aliasing gradient) shape boundary, node opacity applied once
    float alpha = (context.sdf < 0.0 ? 1.0 : 0.0) * v_opacity;`,`
    // Mix with transparent to fade both color AND alpha together (avoids bright halo)
    fragColor = mix(vec4(0.0), color, alpha);
  #endif
}
`);return g}function lc(r,n){var t=new Set;return t.add("u_matrix"),t.add("u_sizeRatio"),t.add("u_correctionRatio"),t.add("u_cameraAngle"),t.add("u_pickingPadding"),t.add("u_nodeDataTexture"),t.add("u_nodeDataTextureWidth"),t.add("u_layerAttributeTexture"),t.add("u_layerAttributeTextureWidth"),t.add("u_layerAttributeTexelsPerNode"),r.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),n.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),Array.from(t)}function uc(r){var n=WebGL2RenderingContext,t=n.UNSIGNED_BYTE,e=n.FLOAT;return[{name:"a_nodeIndex",size:1,type:e},{name:"a_id",size:4,type:t,normalized:!0},{name:"a_opacity",size:1,type:e}]}function Ii(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=r.antialias,i=a===void 0?!0:a;return{vertexShader:oc(n,t),fragmentShader:sc(n,t,e,i),uniforms:lc(n,t),attributes:uc()}}function ws(r,n,t){var e=pn(r,n),a=e.specs;return Object.keys(a).map(function(i){return"flat ".concat(t," ").concat(a[i].size===1?"float":"vec".concat(a[i].size)," v_").concat(i,";")}).join(`
`)}function dc(r){var n,t,e=r.shapes,a=r.layers,i=r.shapeGlobalIds,s=sn(pn(e,a),{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),o=e.length===1?"float inradiusFactor = ".concat(Oe((n=e[0].inradiusFactor)!==null&&n!==void 0?n:1),";"):"float inradiusFactor = ".concat(Oe((t=e[0].inradiusFactor)!==null&&t!==void 0?t:1),`;
  switch (int(shapeId)) {
`).concat(e.map(function(u,d){var c,h=i?i[d]:d;return"    case ".concat(h,": inradiusFactor = ").concat(Oe((c=u.inradiusFactor)!==null&&c!==void 0?c:1),"; break;")}).join(`
`),`
    default: break;
  }`),l=`#version 300 es

in float a_nodeIndex;
in float a_labelWidth;
in float a_labelHeight;
in float a_textHeight;
in float a_positionMode;
in float a_labelAngle;
in vec4 a_backdropColor;
in vec4 a_backdropShadowColor;
in float a_backdropShadowBlur;
in float a_backdropPadding;
in vec4 a_backdropBorderColor;
in vec4 a_backdropExtra; // [borderWidth, cornerRadius, labelPadding, area]
in vec2 a_labelBoxOffset;
in vec2 a_quadCorner;

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_labelMargin;
uniform float u_zoomLabelSizeRatio;
uniform float u_labelPixelSnapping;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_nodeFrameTexture;
uniform int u_nodeFrameTextureWidth;
uniform sampler2D u_layerAttributeTexture;
uniform int u_layerAttributeTextureWidth;
uniform int u_layerAttributeTexelsPerNode;

out vec2 v_uv;
out vec2 v_nodeCenter;
out float v_nodeRadius;
out vec2 v_labelCenter;
out vec2 v_labelHalfSize;
out float v_aaWidth;
out float v_shapeId;
out float v_nodeRotation;
out float v_labelAngle;
out vec4 v_backdropColor;
out vec4 v_backdropShadowColor;
out float v_backdropShadowBlur;
out float v_backdropPadding;
out vec4 v_backdropBorderColor;
out float v_backdropBorderWidth;
out float v_backdropCornerRadius;
out float v_backdropArea;
`.concat(ws(e,a,"out"),`

`).concat(At,`
`).concat(Vt,`
`).concat(gn,`

void main() {
  int nodeIdx = int(a_nodeIndex);
`).concat(s.fetchCode,`
`).concat(s.varyingAssignments,`

  // Node data: (x, y, size, shapeId). shapeId (global) is forwarded to the
  // fragment shader, which keeps the shape SDF for the outline.
  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 nodePosition = nodeData.xy;
  float nodeSize = nodeData.z;
  float shapeId = nodeData.w;

  // Per-node rotation alignment (0 = viewport, 1 = graph). nodeRotation drives
  // the fragment's shape outline; labelRotation turns the label box with camera.
  vec4 nodeFlags = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  float nodeRotation = nodeFlags.r;
  float labelRotation = nodeFlags.g;
  v_nodeRotation = nodeRotation;

  `).concat(xs,`
  // CSS pixel attributes are multiplied by u_pixelRatio to match nodeRadiusPixels,
  // which is already in physical pixels (nodeRadiusNDC * u_resolution.x / 2.0).
  float padding = a_backdropPadding * u_pixelRatio;
  float shadowBlur = a_backdropShadowBlur * u_pixelRatio;
  // Unpack a_backdropExtra: [borderWidth, cornerRadius, labelPadding, area]
  float borderWidth = a_backdropExtra.x * u_pixelRatio;
  float cornerRadius = a_backdropExtra.y * u_pixelRatio;
  float labelPad = a_backdropExtra.z * u_pixelRatio;
  float backdropArea = a_backdropExtra.w;
  // Use 2x shadowBlur so the Gaussian fully decays before the quad edge
  float totalExpansion = shadowBlur * 2.0 + borderWidth;
  float enlargedRadius = nodeRadiusPixels + padding;

  // Circumscribed radius for the quad bounds. Non-circular shapes reach past
  // their inradius out to their circumradius (= enlargedRadius / inradiusFactor),
  // in any direction once rotated. The axis-aligned quad must contain that, or
  // the fill/shadow gets clipped (square corners, triangle tip, etc.).
  `).concat(o,`
  float boundRadius = enlargedRadius / inradiusFactor;

  // Apply zoom-dependent label size scaling
  float zoomScale = u_zoomLabelSizeRatio;
  float labelW = a_labelWidth * zoomScale * u_pixelRatio;
  float labelH = a_labelHeight * zoomScale * u_pixelRatio;
  float labelMargin = u_labelMargin * zoomScale * u_pixelRatio;

  // Only apply labelPad when a label is actually present
  float effectiveLabelPad = labelW > 0.0 ? labelPad : 0.0;
  vec2 labelHalfSize = vec2(labelW * 0.5 + effectiveLabelPad, labelH * 0.5 + effectiveLabelPad);
  vec2 labelOffset = vec2(0.0);

  // Effective label angle: intrinsic angle plus the camera angle when the label
  // is graph-aligned, so the box orbits the node in lockstep with the frame-pass.
  float labelAngle = a_labelAngle - labelRotation * u_cameraAngle;
  float la_c = cos(labelAngle);
  float la_s = sin(labelAngle);
  mat2 labelRotMat = mat2(la_c, -la_s, la_s, la_c);

  vec3 nodeClip = u_matrix * vec3(nodePosition, 1.0);
  vec2 snapDelta = vec2(0.0);

  if (labelW > 0.0) {
    // labelW > 0.0 means this node's label is displayed, so the frame-pass wrote
    // its edge distance this frame.
    float edgeDistPixels = nodeRadiusPixels * readFrameTexel(u_nodeFrameTexture, u_nodeFrameTextureWidth, nodeIdx).r;
    // labelMargin matches the label shader's margin (gap from node edge to text)
    float labelStart = edgeDistPixels + labelMargin;
    // Above/below center on the actual glyph height, not the font line box, so
    // the box stays aligned with the rendered text (matches labelBoxCenter()).
    float textHalf = a_textHeight * zoomScale * u_pixelRatio * 0.5;

    // Snap node center to pixel grid so label/backdrop/attachment move as a unit
    vec2 nodeScreen = vec2(
      (nodeClip.x + 1.0) * u_resolution.x,
      (1.0 - nodeClip.y) * u_resolution.y
    ) * 0.5;
    snapDelta = (round(nodeScreen) - nodeScreen) * u_labelPixelSnapping;

    if (a_positionMode < 0.5) {
      // Right: box spans from node center to text end + padding
      float boxRightEdge = labelStart + labelW + labelPad;
      labelOffset = vec2(boxRightEdge * 0.5, 0.0);
      labelHalfSize.x = boxRightEdge * 0.5;
    } else if (a_positionMode < 1.5) {
      // Left: mirror of right
      float boxLeftEdge = labelStart + labelW + labelPad;
      labelOffset = vec2(-boxLeftEdge * 0.5, 0.0);
      labelHalfSize.x = boxLeftEdge * 0.5;
    } else if (a_positionMode < 2.5) {
      // Above: text bottom at labelStart, centered horizontally
      labelOffset = vec2(0.0, -(labelStart + textHalf));
    } else if (a_positionMode < 3.5) {
      // Below: text top at labelStart, centered horizontally
      labelOffset = vec2(0.0, labelStart + textHalf);
    }
    // over (>=4): labelOffset stays (0,0) — text centered on the node.

    // The attachment-cover shift is in label space (like the attachment itself),
    // so rotate it together with the position offset — otherwise the box drifts
    // off the attachment as the label angle grows.
    labelOffset = labelRotMat * (labelOffset + a_labelBoxOffset * zoomScale * u_pixelRatio);
  }

  // For node-only mode, zero out label dimensions
  if (backdropArea > 0.5 && backdropArea < 1.5) {
    labelHalfSize = vec2(0.0);
    labelOffset = vec2(0.0);
  }

  vec2 minBound, maxBound;

  bool hasLabelBounds = labelW > 0.0 && (backdropArea > 1.5 || backdropArea < 0.5);

  if (hasLabelBounds) {
    // Union with label bounds (area=both) or label-only bounds (area=label)
    vec2 labelMin, labelMax;

    if (a_labelAngle != 0.0) {
      vec2 corner1 = labelOffset + labelRotMat * vec2(-labelHalfSize.x, -labelHalfSize.y);
      vec2 corner2 = labelOffset + labelRotMat * vec2(labelHalfSize.x, -labelHalfSize.y);
      vec2 corner3 = labelOffset + labelRotMat * vec2(labelHalfSize.x, labelHalfSize.y);
      vec2 corner4 = labelOffset + labelRotMat * vec2(-labelHalfSize.x, labelHalfSize.y);
      labelMin = min(min(corner1, corner2), min(corner3, corner4));
      labelMax = max(max(corner1, corner2), max(corner3, corner4));
    } else {
      labelMin = labelOffset - labelHalfSize;
      labelMax = labelOffset + labelHalfSize;
    }

    if (backdropArea > 1.5) {
      // Label-only: bounds from label rect only
      minBound = labelMin - totalExpansion;
      maxBound = labelMax + totalExpansion;
    } else {
      // Both: union of node + label
      minBound = min(-vec2(boundRadius), labelMin) - totalExpansion;
      maxBound = max(vec2(boundRadius), labelMax) + totalExpansion;
    }
  } else {
    // Node-only or no visible label
    float totalRadius = boundRadius + totalExpansion;
    minBound = -vec2(totalRadius);
    maxBound = vec2(totalRadius);
  }

  vec2 quadSize = maxBound - minBound;
  vec2 quadCenter = (minBound + maxBound) * 0.5;

  vec2 localPos = quadCenter + a_quadCorner * quadSize * 0.5 + snapDelta;
  vec2 ndcOffset = localPos * 2.0 / u_resolution;
  ndcOffset.y = -ndcOffset.y;

  gl_Position = vec4(nodeClip.xy + ndcOffset, 0.0, 1.0);

  v_uv = localPos;
  v_nodeCenter = vec2(0.0);
  v_nodeRadius = nodeRadiusPixels;
  v_labelCenter = labelOffset;
  v_labelHalfSize = labelHalfSize;
  v_aaWidth = 1.0;
  v_shapeId = shapeId;
  v_labelAngle = labelAngle;
  v_backdropColor = a_backdropColor;
  v_backdropShadowColor = a_backdropShadowColor;
  v_backdropShadowBlur = a_backdropShadowBlur;
  v_backdropPadding = a_backdropPadding;
  v_backdropBorderColor = a_backdropBorderColor;
  v_backdropBorderWidth = borderWidth;
  v_backdropCornerRadius = cornerRadius;
  v_backdropArea = backdropArea;
}
`);return l}function cc(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=Ba(n),i=Nn(n).map(function(h){return"uniform ".concat(h.type," ").concat(h.name,";")}).join(`
`),s=function(g){return br(g,"nodeUV","1.0")},o;if(n.length===1)o="float nodeSdfNormalized = ".concat(s(n[0]),";");else{var l=n.map(function(h,g){var v=e?e[g]:g;return"    case ".concat(v,": nodeSdfNormalized = ").concat(s(h),"; break;")}).join(`
`),u=s(n[0]);o=`float nodeSdfNormalized;
  int shapeId = int(v_shapeId);
  switch (shapeId) {
`.concat(l,`
    default: nodeSdfNormalized = `).concat(u,`;
  }`)}var d=`float effectiveRadius = max(enlargedRadius - cornerRadius, 0.01);
  float ca = u_cameraAngle * v_nodeRotation;
  float ca_c = cos(ca);
  float ca_s = sin(ca);
  vec2 rotatedScreenUV = mat2(ca_c, -ca_s, ca_s, ca_c) * screenUV;
  vec2 nodeUV = vec2(rotatedScreenUV.x, -rotatedScreenUV.y) / effectiveRadius;`,c=`#version 300 es
precision highp float;

in vec2 v_uv;
in vec2 v_nodeCenter;
in float v_nodeRadius;
in vec2 v_labelCenter;
in vec2 v_labelHalfSize;
in float v_aaWidth;
in float v_shapeId;
in float v_nodeRotation;
in float v_labelAngle;
in vec4 v_backdropColor;
in vec4 v_backdropShadowColor;
in float v_backdropShadowBlur;
in float v_backdropPadding;
in vec4 v_backdropBorderColor;
in float v_backdropBorderWidth;
in float v_backdropCornerRadius;
in float v_backdropArea;
`.concat(ws(n,t,"in"),`

uniform float u_cameraAngle;
`).concat(i,`

layout(location = 0) out vec4 fragColor;
layout(location = 1) out vec4 fragPicking;

`).concat(a,`
`).concat(Vd,`
`).concat(qd,`
`).concat(Xd,`
`).concat(Yd,`

void main() {
  vec4 backdropColor = v_backdropColor;
  vec4 shadowColor = v_backdropShadowColor;
  float shadowBlur = v_backdropShadowBlur;
  float padding = v_backdropPadding;
  vec4 borderColor = v_backdropBorderColor;
  float borderWidth = v_backdropBorderWidth;
  float cornerRadius = v_backdropCornerRadius;

  float enlargedRadius = v_nodeRadius + padding;
  vec2 screenUV = v_uv - v_nodeCenter;
  `).concat(d,`

  // Query the correct shape SDF based on shapeId
  `).concat(o,`
  float nodeSdfPixels = nodeSdfNormalized * effectiveRadius - cornerRadius;

  // Label SDF with optional corner radius and rotation
  float labelSdfPixels;
  if (v_labelHalfSize.x > 0.0) {
    vec2 labelP = v_uv - v_labelCenter;
    labelSdfPixels = sdfRoundedRotatedBox(labelP, v_labelHalfSize, v_labelAngle, cornerRadius);
  } else {
    labelSdfPixels = 10000.0;
  }

  // Select area: 0=both, 1=node, 2=label
  float combinedSdf;
  if (v_backdropArea > 1.5) {
    combinedSdf = labelSdfPixels;
  } else if (v_backdropArea > 0.5) {
    combinedSdf = nodeSdfPixels;
  } else {
    combinedSdf = min(nodeSdfPixels, labelSdfPixels);
  }

  // Fill + border composite
  float outerEdge = smoothstep(v_aaWidth, -v_aaWidth, combinedSdf);
  vec4 background;
  if (borderWidth > 0.5) {
    float innerEdge = smoothstep(v_aaWidth, -v_aaWidth, combinedSdf + borderWidth);
    float fillAlpha = innerEdge * backdropColor.a;
    vec4 fill = vec4(backdropColor.rgb * fillAlpha, fillAlpha);
    float borderAlpha = (outerEdge - innerEdge) * borderColor.a;
    vec4 border = vec4(borderColor.rgb * borderAlpha, borderAlpha);
    background = fill + border * (1.0 - fill.a);
  } else {
    float fillAlpha = outerEdge * backdropColor.a;
    background = vec4(backdropColor.rgb * fillAlpha, fillAlpha);
  }

  // Gaussian-like shadow falloff (mimics canvas shadowBlur)
  vec4 shadow = vec4(0.0);
  float sigma = shadowBlur / 2.5;
  if (sigma > 0.001) {
    float shadowDist = max(0.0, combinedSdf);
    float shadowAlpha = exp(-(shadowDist * shadowDist) / (2.0 * sigma * sigma)) * shadowColor.a;
    shadow = vec4(shadowColor.rgb * shadowAlpha, shadowAlpha);
  }

  fragColor = background + shadow * (1.0 - background.a);
  fragPicking = vec4(0.0);
}
`);return c}function hc(r){var n=["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"],t=$(Nn(r)),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.includes(a.name)||n.push(a.name)}}catch(i){t.e(i)}finally{t.f()}return n}function fc(r){return{vertexShader:dc(r),fragmentShader:cc(r),uniforms:hc(r.shapes)}}function gc(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=e.shapes,u=e.layers,d=e.getAttributeTexture,c=e.shapeGlobalIds;if(l.length===0)throw new Error("createBackdropProgram: at least one shape must be provided in 'shapes'");var h=(a=o.margin)!==null&&a!==void 0?a:5,g=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},v={shapes:l,layers:u,shapeGlobalIds:c},_=fc(v),b=(function(f){function y(){var m;Te(this,y);for(var p=arguments.length,x=new Array(p),T=0;T<p;T++)x[T]=arguments[T];return m=Xe(this,y,[].concat(x)),F(m,"totalBackdropCount",0),F(m,"bufferCapacity",0),m}return Ye(y,f),Se(y,[{key:"getDefinition",value:function(){var p=WebGL2RenderingContext,x=p.FLOAT,T=p.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:_.vertexShader,FRAGMENT_SHADER_SOURCE:_.fragmentShader,METHOD:T,UNIFORMS:_.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:x},{name:"a_labelWidth",size:1,type:x},{name:"a_labelHeight",size:1,type:x},{name:"a_textHeight",size:1,type:x},{name:"a_positionMode",size:1,type:x},{name:"a_labelAngle",size:1,type:x},{name:"a_backdropColor",size:4,type:x},{name:"a_backdropShadowColor",size:4,type:x},{name:"a_backdropShadowBlur",size:1,type:x},{name:"a_backdropPadding",size:1,type:x},{name:"a_backdropBorderColor",size:4,type:x},{name:"a_backdropExtra",size:4,type:x},{name:"a_labelBoxOffset",size:2,type:x}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:x}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processBackdrop",value:function(p,x){var T=this.floats,E=this.STRIDE,A=p*E;T[A++]=x.nodeIndex,T[A++]=x.labelWidth,T[A++]=x.labelHeight,T[A++]=x.textHeight,T[A++]=Rn[x.position],T[A++]=x.labelAngle,T[A++]=x.backdropColor[0],T[A++]=x.backdropColor[1],T[A++]=x.backdropColor[2],T[A++]=x.backdropColor[3],T[A++]=x.backdropShadowColor[0],T[A++]=x.backdropShadowColor[1],T[A++]=x.backdropShadowColor[2],T[A++]=x.backdropShadowColor[3],T[A++]=x.backdropShadowBlur,T[A++]=x.backdropPadding,T[A++]=x.backdropBorderColor[0],T[A++]=x.backdropBorderColor[1],T[A++]=x.backdropBorderColor[2],T[A++]=x.backdropBorderColor[3],T[A++]=x.backdropBorderWidth,T[A++]=x.backdropCornerRadius,T[A++]=x.backdropLabelPadding,T[A++]=x.backdropArea,T[A++]=x.labelBoxOffset[0],T[A++]=x.labelBoxOffset[1]}},{key:"setUniforms",value:function(p,x){var T=x.gl,E=x.uniformLocations;T.uniformMatrix3fv(E.u_matrix,!1,p.matrix),T.uniform1f(E.u_sizeRatio,p.sizeRatio),T.uniform1f(E.u_correctionRatio,p.correctionRatio),T.uniform1f(E.u_cameraAngle,p.cameraAngle),T.uniform2f(E.u_resolution,p.width*p.pixelRatio,p.height*p.pixelRatio),T.uniform1f(E.u_pixelRatio,p.pixelRatio),T.uniform1f(E.u_labelMargin,y.labelMargin),T.uniform1f(E.u_zoomLabelSizeRatio,1/g(p.zoomRatio)),T.uniform1f(E.u_labelPixelSnapping,p.labelPixelSnapping),T.uniform1i(E.u_nodeDataTexture,p.nodeDataTextureUnit),T.uniform1i(E.u_nodeDataTextureWidth,p.nodeDataTextureWidth),T.uniform1i(E.u_nodeFrameTexture,p.nodeFrameTextureUnit),T.uniform1i(E.u_nodeFrameTextureWidth,p.nodeFrameTextureWidth);var A=d();E.u_layerAttributeTexture&&A&&(A.bind(Pt),T.uniform1i(E.u_layerAttributeTexture,Pt),T.uniform1i(E.u_layerAttributeTextureWidth,A.getTextureWidth()),T.uniform1i(E.u_layerAttributeTexelsPerNode,A.getTexelsPerItem()));var C=$(Nn(l)),R;try{for(C.s();!(R=C.n()).done;){var z=R.value;this.setTypedUniform(z,x)}}catch(k){C.e(k)}finally{C.f()}}},{key:"hasNothingToRender",value:function(){return this.totalBackdropCount===0}},{key:"drawWebGL",value:function(p,x){var T=x.gl;this.totalBackdropCount!==0&&(this.isInstanced?T.drawArraysInstanced(p,0,this.VERTICES,this.totalBackdropCount):T.drawArrays(p,0,this.totalBackdropCount*this.VERTICES))}},{key:"reallocate",value:function(p){this.totalBackdropCount=p,p>this.bufferCapacity&&(this.bufferCapacity=Math.max(p,Math.ceil(this.bufferCapacity*1.5)||10),qe(y,"reallocate",this)([this.bufferCapacity]))}}])})(Ft);return F(b,"labelMargin",h),new b(r,n,t)}var As=(function(r){function n(){var t;Te(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Xe(this,n,[].concat(a)),F(t,"totalCharacterCount",0),F(t,"bufferCapacity",0),t}return Ye(n,r),Se(n,[{key:"processLabel",value:function(e,a,i){if(i.hidden||!i.text)return 0;for(var s=i.text,o=s.length,l=0;l<o;l++){var u=s[l];this.processCharacter(a+l,i,u,l)}return o}},{key:"hasNothingToRender",value:function(){return this.totalCharacterCount===0}},{key:"drawWebGL",value:function(e,a){var i=a.gl;this.totalCharacterCount!==0&&(this.isInstanced?i.drawArraysInstanced(e,0,this.VERTICES,this.totalCharacterCount):i.drawArrays(e,0,this.totalCharacterCount*this.VERTICES))}},{key:"reallocate",value:function(e){this.totalCharacterCount=e,e>this.bufferCapacity&&(this.bufferCapacity=Math.max(e,Math.ceil(this.bufferCapacity*1.5)||1e3),qe(n,"reallocate",this)([this.bufferCapacity]))}}])})(Ft);function pc(){var r=`#version 300 es

in float a_nodeIndex;
in vec4 a_id;
in vec4 a_color;
in float a_labelWidth;
in float a_labelHeight;
in float a_textHeight;
in float a_positionMode;
in float a_labelAngle;
in float a_padding;
in vec2 a_quadCorner;

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_labelMargin;
uniform float u_zoomLabelSizeRatio;
uniform float u_labelPixelSnapping;
uniform float u_pickingPadding;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_nodeFrameTexture;
uniform int u_nodeFrameTextureWidth;

out vec4 v_id;
out vec4 v_color;

`.concat(At,`
`).concat(Vt,`
`).concat(gn,`
`).concat(Ss,`

void main() {
  int nodeIdx = int(a_nodeIndex);

  // Node data: (x, y, size, shapeId).
  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 nodePosition = nodeData.xy;
  float nodeSize = nodeData.z;

  // Shape-aware edge distance, read once from the shared frame texture.
  float edgeDist = readFrameTexel(u_nodeFrameTexture, u_nodeFrameTextureWidth, nodeIdx).r;

  // Per-node label rotation alignment: 0 = viewport, 1 = label turns with camera.
  float labelRotation = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).g;

  `).concat(xs,`

  float zoomScale = u_zoomLabelSizeRatio;
  float labelW = a_labelWidth * zoomScale * u_pixelRatio;
  float labelH = a_labelHeight * zoomScale * u_pixelRatio;
  float labelMargin = u_labelMargin * zoomScale * u_pixelRatio;
#ifdef PICKING_MODE
  float padding = u_pickingPadding * u_pixelRatio;
#else
  float padding = a_padding * u_pixelRatio;
#endif

  if (labelW <= 0.0) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    v_id = vec4(0.0);
    v_color = vec4(0.0);
    return;
  }

  vec2 labelHalfSize = vec2(labelW * 0.5 + padding, labelH * 0.5 + padding);
  vec2 labelOffset = vec2(0.0);

  // Graph-aligned labels add the camera angle so the rect orbits with the text.
  float labelAngle = a_labelAngle - labelRotation * u_cameraAngle;
  float la_c = cos(labelAngle);
  float la_s = sin(labelAngle);
  mat2 labelRotMat = mat2(la_c, -la_s, la_s, la_c);

  vec3 nodeClip = u_matrix * vec3(nodePosition, 1.0);
  vec2 nodeScreen = vec2(
    (nodeClip.x + 1.0) * u_resolution.x,
    (1.0 - nodeClip.y) * u_resolution.y
  ) * 0.5;
  vec2 snapDelta = (round(nodeScreen) - nodeScreen) * u_labelPixelSnapping;

  if (a_positionMode < 4.0) {
    float labelStart = nodeRadiusPixels * edgeDist + labelMargin;
    float textHalf = a_textHeight * zoomScale * u_pixelRatio * 0.5;
    // Box center uses the text half-size; the padding expands the quad below.
    labelOffset = labelRotMat * labelBoxCenter(a_positionMode, labelStart, vec2(labelW * 0.5, labelH * 0.5), textHalf);
  }

  // Rotate the rect with the label so it stays aligned with the (rotated) text.
  vec2 localPos = labelOffset + labelRotMat * (a_quadCorner * labelHalfSize);
  vec2 ndcOffset = (localPos + snapDelta) * 2.0 / u_resolution;
  ndcOffset.y = -ndcOffset.y;

  gl_Position = vec4(nodeClip.xy + ndcOffset, 0.0, 1.0);
  v_id = a_id;
  v_color = a_color;
}
`);return r}var vc=`#version 300 es
precision highp float;

in vec4 v_id;
in vec4 v_color;

out vec4 fragColor;

void main() {
  #ifdef PICKING_MODE
    fragColor = v_id;
  #else
    if (v_color.a <= 0.0) discard;
    // v_color is non-premultiplied RGBA (0-1); convert to premultiplied for blending
    fragColor = vec4(v_color.rgb * v_color.a, v_color.a);
  #endif
}
`;function mc(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:Fn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=pc(),c=(function(h){function g(){var v;Te(this,g);for(var _=arguments.length,b=new Array(_),f=0;f<_;f++)b[f]=arguments[f];return v=Xe(this,g,[].concat(b)),F(v,"totalCount",0),F(v,"bufferCapacity",0),v}return Ye(g,h),Se(g,[{key:"getDefinition",value:function(){var _=WebGL2RenderingContext,b=_.FLOAT,f=_.UNSIGNED_BYTE,y=_.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:vc,METHOD:y,UNIFORMS:["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:b},{name:"a_id",size:4,type:f,normalized:!0},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_labelWidth",size:1,type:b},{name:"a_labelHeight",size:1,type:b},{name:"a_textHeight",size:1,type:b},{name:"a_positionMode",size:1,type:b},{name:"a_labelAngle",size:1,type:b},{name:"a_padding",size:1,type:b}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:b}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processLabelBackground",value:function(_,b){var f=this.floats,y=this.ints,m=_*this.STRIDE;f[m++]=b.nodeIndex,y[m++]=b.id,f[m++]=b.color,f[m++]=b.labelWidth,f[m++]=b.labelHeight,f[m++]=b.textHeight,f[m++]=b.positionMode,f[m++]=b.labelAngle,f[m++]=b.padding}},{key:"setUniforms",value:function(_,b){var f=b.gl,y=b.uniformLocations;f.uniformMatrix3fv(y.u_matrix,!1,_.matrix),f.uniform1f(y.u_sizeRatio,_.sizeRatio),f.uniform1f(y.u_correctionRatio,_.correctionRatio),f.uniform1f(y.u_cameraAngle,_.cameraAngle),f.uniform2f(y.u_resolution,_.width*_.pixelRatio,_.height*_.pixelRatio),f.uniform1f(y.u_pixelRatio,_.pixelRatio),f.uniform1f(y.u_labelMargin,g.labelMargin),f.uniform1f(y.u_zoomLabelSizeRatio,1/u(_.zoomRatio)),f.uniform1f(y.u_labelPixelSnapping,_.labelPixelSnapping),f.uniform1f(y.u_pickingPadding,_.labelPickingPadding),f.uniform1i(y.u_nodeDataTexture,_.nodeDataTextureUnit),f.uniform1i(y.u_nodeDataTextureWidth,_.nodeDataTextureWidth),f.uniform1i(y.u_nodeFrameTexture,_.nodeFrameTextureUnit),f.uniform1i(y.u_nodeFrameTextureWidth,_.nodeFrameTextureWidth)}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(_,b){var f=b.gl;this.totalCount!==0&&f.drawArraysInstanced(f.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(_){this.totalCount=_,_>this.bufferCapacity&&(this.bufferCapacity=Math.max(_,Math.ceil(this.bufferCapacity*1.5)||10),qe(g,"reallocate",this)([this.bufferCapacity]))}}])})(Ft);return F(c,"labelMargin",l),new c(r,n,t)}var xt={fontSize:64,buffer:8,radius:24,cutoff:.25,maxTextureSize:2048,debounceTimeout:100},_n=2,Dn=1e20;function bc(r,n,t,e,a){var i=r+a*4,s=document.createElement("canvas");s.width=i,s.height=i;var o=s.getContext("2d",{willReadFrequently:!0});return o.font="".concat(e," ").concat(t," ").concat(r,"px ").concat(n),o.textBaseline="alphabetic",o.textAlign="left",o.fillStyle="black",{ctx:o,canvasSize:i,gridOuter:new Float64Array(i*i),gridInner:new Float64Array(i*i),f:new Float64Array(i),z:new Float64Array(i+1),v:new Uint16Array(i)}}function yc(r,n,t,e,a){var i=r.ctx,s=r.canvasSize,o=i.measureText(n),l=o.width,u=o.actualBoundingBoxAscent,d=o.actualBoundingBoxDescent,c=o.actualBoundingBoxLeft,h=o.actualBoundingBoxRight,g=Math.ceil(u),v=Math.ceil(c),_=Math.max(0,Math.min(s-t,Math.ceil(c)+Math.ceil(h))),b=Math.min(s-t,g+Math.ceil(d)),f=_+2*t,y=b+2*t,m=Math.max(f*y,0),p=new Uint8ClampedArray(m),x={data:p,width:f,height:y,glyphWidth:_,glyphHeight:b,glyphTop:g,glyphLeft:v,glyphAdvance:l};if(_===0||b===0)return x;var T=r.gridInner,E=r.gridOuter;i.clearRect(t,t,_,b),i.fillText(n,t+v,t+g);var A=i.getImageData(t,t,_,b);E.fill(Dn,0,m),T.fill(0,0,m);for(var C=0;C<b;C++)for(var R=0;R<_;R++){var z=A.data[4*(C*_+R)+3]/255;if(z!==0){var k=(C+t)*f+R+t;if(z===1)E[k]=0,T[k]=Dn;else{var S=.5-z;E[k]=S>0?S*S:0,T[k]=S<0?S*S:0}}}Fi(E,0,0,f,y,f,r.f,r.v,r.z),Fi(T,t,t,_,b,f,r.f,r.v,r.z);for(var N=0;N<m;N++){var M=Math.sqrt(E[N])-Math.sqrt(T[N]);p[N]=Math.round(255-255*(M/e+a))}return x}function Fi(r,n,t,e,a,i,s,o,l){for(var u=n;u<n+e;u++)Ni(r,t*i+u,i,a,s,o,l);for(var d=t;d<t+a;d++)Ni(r,d*i+n,1,e,s,o,l)}function Ni(r,n,t,e,a,i,s){i[0]=0,s[0]=-Dn,s[1]=Dn,a[0]=r[n];for(var o=1,l=0,u=0;o<e;o++){a[o]=r[n+o*t];var d=o*o;do{var c=i[l];u=(a[o]-a[c]+d-c*c)/(o-c)/2}while(u<=s[l]&&--l>-1);l++,i[l]=o,s[l]=u,s[l+1]=Dn}for(var h=0,g=0;h<e;h++){for(;s[g+1]<h;)g++;var v=i[g],_=h-v;r[n+h*t]=a[v]+_*_}}var ln=(function(r){function n(){var t,e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};return Te(this,n),t=Xe(this,n),F(t,"fonts",new Map),F(t,"textures",[]),F(t,"cursor",{x:0,y:0,rowHeight:0,atlasIndex:0}),F(t,"pendingGlyphs",[]),F(t,"debounceTimer",null),t.options=K(K({},xt),e),t.canvas=document.createElement("canvas"),t.canvas.width=t.options.maxTextureSize,t.canvas.height=t.options.maxTextureSize,t.ctx=t.canvas.getContext("2d",{willReadFrequently:!0}),t.measureCanvas=document.createElement("canvas"),t.measureCtx=t.measureCanvas.getContext("2d"),t.textures.push(t.ctx.getImageData(0,0,1,1)),t}return Ye(n,r),Se(n,[{key:"getFontKey",value:function(e){return"".concat(e.family,"-").concat(e.weight,"-").concat(e.style)}},{key:"registerFont",value:function(e){var a=this.getFontKey(e);if(this.fonts.has(a))return a;var i=bc(this.options.fontSize,e.family,e.weight,e.style,this.options.buffer);return this.fonts.set(a,{descriptor:e,generator:i,glyphs:new Map}),a}},{key:"ensureGlyphs",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered. Call registerFont() first.'));var s=!1,o=$(e),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.codePointAt(0);d!==void 0&&(i.glyphs.has(d)||(this.pendingGlyphs.push({fontKey:a,charCode:d}),s=!0))}}catch(c){o.e(c)}finally{o.f()}s&&this.scheduleTextureGeneration()}},{key:"measureText",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered.'));var s=i.descriptor,o=s.family,l=s.weight,u=s.style;return this.measureCtx.font="".concat(u," ").concat(l," ").concat(this.options.fontSize,"px ").concat(o),this.measureCtx.measureText(e).width}},{key:"getGlyph",value:function(e,a){var i=this.fonts.get(a);if(i)return i.glyphs.get(e)}},{key:"getTextures",value:function(){return this.textures}},{key:"getFontCount",value:function(){return this.fonts.size}},{key:"getGlyphCount",value:function(){var e=0,a=$(this.fonts.values()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;e+=s.glyphs.size}}catch(o){a.e(o)}finally{a.f()}return e}},{key:"hasPendingGlyphs",value:function(){return this.pendingGlyphs.length>0}},{key:"flush",value:function(){this.debounceTimer&&(clearTimeout(this.debounceTimer),this.debounceTimer=null),this.generateTextures()}},{key:"destroy",value:function(){this.debounceTimer&&clearTimeout(this.debounceTimer),this.fonts.clear(),this.textures=[],this.pendingGlyphs=[],this.removeAllListeners()}},{key:"scheduleTextureGeneration",value:function(){var e=this;this.debounceTimer===null&&(this.options.debounceTimeout===null?this.generateTextures():this.debounceTimer=setTimeout(function(){e.debounceTimer=null,e.generateTextures()},this.options.debounceTimeout))}},{key:"generateTextures",value:function(){if(this.pendingGlyphs.length!==0){var e=this.options,a=e.maxTextureSize,i=e.buffer,s=e.radius,o=e.cutoff,l=$(this.pendingGlyphs),u;try{for(l.s();!(u=l.n()).done;){var d=u.value,c=d.fontKey,h=d.charCode,g=this.fonts.get(c);if(!(!g||g.glyphs.has(h))){var v=String.fromCodePoint(h),_=yc(g.generator,v,i,s,o),b=_.width,f=_.height;this.cursor.x+b+_n>a&&(this.cursor.x=0,this.cursor.y+=this.cursor.rowHeight+_n,this.cursor.rowHeight=0),this.cursor.y+f+_n>a&&(this.finalizeCurrentTexture(),this.cursor={x:0,y:0,rowHeight:0,atlasIndex:this.cursor.atlasIndex+1},this.ctx.clearRect(0,0,a,a));for(var y=_.data,m=new Uint8ClampedArray(b*f*4),p=0;p<y.length;p++){var x=p*4;m[x]=255,m[x+1]=255,m[x+2]=255,m[x+3]=y[p]}var T=new ImageData(m,b,f);this.ctx.putImageData(T,this.cursor.x,this.cursor.y);var E={charCode:h,width:_.glyphWidth,height:_.glyphHeight,bearingX:-_.glyphLeft-i,bearingY:_.glyphTop+i,advance:_.glyphAdvance,atlasX:this.cursor.x,atlasY:this.cursor.y,atlasWidth:b,atlasHeight:f,atlasIndex:this.cursor.atlasIndex};g.glyphs.set(h,E),this.cursor.x+=b+_n,this.cursor.rowHeight=Math.max(this.cursor.rowHeight,f)}}}catch(A){l.e(A)}finally{l.f()}this.finalizeCurrentTexture(),this.pendingGlyphs=[],this.emit(n.ATLAS_UPDATED_EVENT,{textures:this.textures,glyphCount:this.getGlyphCount()})}}},{key:"finalizeCurrentTexture",value:function(){var e=this.options.maxTextureSize,a=this.cursor.y>0||this.cursor.rowHeight>0,i=Math.min(e,Math.max(this.cursor.x,a?e:1)),s=Math.min(e,this.cursor.y+this.cursor.rowHeight+_n),o=this.ctx.getImageData(0,0,i,s);this.cursor.atlasIndex>=this.textures.length?this.textures.push(o):this.textures[this.cursor.atlasIndex]=o}}])})(Aa.EventEmitter);F(ln,"ATLAS_UPDATED_EVENT","atlasUpdated");var xc=xt.fontSize;function _c(){var r=`  // -------------------------------------------------------------------------
  // Step 3: Calculate position offset from the shared edge distance
  // -------------------------------------------------------------------------
  vec2 positionOffset = vec2(0.0);

  if (a_positionMode < 4.0) {
    vec2 screenDir = getLabelDirection(a_positionMode);
    float boundaryDistPixels = nodeRadiusPixels * edgeDist;
    positionOffset = screenDir * (boundaryDistPixels + margin);
  }`,n=`#version 300 es

// ============================================================================
// Attributes
// ============================================================================

// Per-character (instanced)
in float a_nodeIndex;        // Index into node data texture
in vec2 a_charOffset;        // Character offset from label origin (pixels)
in vec2 a_charSize;          // Character dimensions (pixels)
in vec4 a_texCoords;         // Atlas coords: (x, y, width, height) in pixels
in vec4 a_color;             // Text color (RGBA)
in float a_margin;           // Gap between node edge and label (pixels)
in float a_positionMode;     // Position: 0=right, 1=left, 2=above, 3=below, 4=over
in float a_labelWidth;       // Total label width (pixels)
in float a_labelHeight;      // Label height (pixels)
in float a_verticalCenter;   // Vertical center offset from baseline (pixels)
in float a_textHeight;       // Actual text height: maxAscent + maxDescent (pixels)
in float a_labelAngle;       // Label rotation angle (radians)

// Per-vertex (constant quad corners)
in vec2 a_quadCorner;        // Quad corner: [-1,-1], [1,-1], [-1,1], [1,1]

// ============================================================================
// Uniforms
// ============================================================================

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform vec2 u_resolution;
uniform vec2 u_atlasSize;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_nodeFrameTexture;
uniform int u_nodeFrameTextureWidth;
uniform float u_zoomLabelSizeRatio;
uniform float u_labelPixelSnapping;
uniform float u_pixelRatio;

// ============================================================================
// Varyings
// ============================================================================

out vec2 v_texCoord;
out vec4 v_color;
out float v_fontScale;

// ============================================================================
// Constants
// ============================================================================

const float bias = 255.0 / 254.0;
const float ATLAS_FONT_SIZE = `.concat(Oe(xc),`;

// ============================================================================
// Helper Functions
// ============================================================================

`).concat(At,`
`).concat(Vt,`
`).concat(gn,`
`).concat(Ts,`

// ============================================================================
// Main
// ============================================================================

void main() {
  // -------------------------------------------------------------------------
  // Step 0: Fetch node data + shared edge distance from textures
  // -------------------------------------------------------------------------
  // Node-data texture format: vec4(x, y, size, shapeId)
  // 2D texture layout: texCoord = (index % width, index / width)
  int nodeIdx = int(a_nodeIndex);
  vec4 nodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  vec2 a_anchorPosition = nodeData.xy;
  float a_nodeSize = nodeData.z;

  // Normalized edge distance from the shared frame texture (the frame-pass ran
  // the SDF search once; the label just reads the result).
  float edgeDist = readFrameTexel(u_nodeFrameTexture, u_nodeFrameTextureWidth, nodeIdx).r;

  // Per-node label rotation alignment: 0 = viewport, 1 = label turns with camera.
  float labelRotation = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).g;

  // Apply zoom-dependent label size scaling
  // Positional values are in CSS pixels; multiply by u_pixelRatio to convert to
  // physical pixels, which is what the NDC conversion (/ u_resolution) expects.
  float zoomScale = u_zoomLabelSizeRatio;
  float margin = a_margin * zoomScale * u_pixelRatio;
  vec2 charOffset = a_charOffset * zoomScale * u_pixelRatio;
  vec2 charSize = a_charSize * zoomScale * u_pixelRatio;
  float labelWidth = a_labelWidth * zoomScale * u_pixelRatio;
  float labelHeight = a_labelHeight * zoomScale;

  // Font scale: ratio of CSS label size to the base atlas font size.
  // Divided by u_pixelRatio because the atlas is generated at ATLAS_FONT_SIZE * pixelRatio,
  // which cancels out the u_pixelRatio in the fragment shader's gamma formula and keeps
  // the anti-aliasing band width consistent across pixel densities.
  v_fontScale = a_labelHeight * zoomScale / (ATLAS_FONT_SIZE * u_pixelRatio);

  // -------------------------------------------------------------------------
  // Step 1: Transform node position to clip space
  // -------------------------------------------------------------------------
  vec3 anchorClip = u_matrix * vec3(a_anchorPosition, 1.0);

  // -------------------------------------------------------------------------
  // Step 2: Convert node size to screen pixels
  // -------------------------------------------------------------------------
  float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
  float nodeRadiusGraphSpace = a_nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
  float nodeRadiusNDC = nodeRadiusGraphSpace * matrixScaleX;
  float nodeRadiusPixels = nodeRadiusNDC * u_resolution.x / 2.0;

`).concat(r,`

  // -------------------------------------------------------------------------
  // Step 4: Calculate final vertex position
  // -------------------------------------------------------------------------
  vec2 cornerOffset = (a_quadCorner + 1.0) * 0.5;
  vec2 charPixelPos = positionOffset + charOffset + cornerOffset * charSize;

  // Apply text alignment based on position mode
  float verticalCenter = a_verticalCenter * zoomScale * u_pixelRatio;
  float textHeight = a_textHeight * zoomScale * u_pixelRatio;
  float baselineToDescent = textHeight / 2.0 - verticalCenter;
  float baselineToAscent = textHeight / 2.0 + verticalCenter;

  if (a_positionMode < 0.5) {
    // Right: vertically center
    charPixelPos.y += verticalCenter;
  } else if (a_positionMode < 1.5) {
    // Left: right-align and vertically center
    charPixelPos.x -= labelWidth;
    charPixelPos.y += verticalCenter;
  } else if (a_positionMode < 2.5) {
    // Above: center horizontally, bottom of text at anchor
    charPixelPos.x -= labelWidth * 0.5;
    charPixelPos.y -= baselineToDescent;
  } else if (a_positionMode < 3.5) {
    // Below: center horizontally, top of text at anchor
    charPixelPos.x -= labelWidth * 0.5;
    charPixelPos.y += baselineToAscent;
  } else {
    // Over: center both
    charPixelPos.x -= labelWidth * 0.5;
    charPixelPos.y += verticalCenter;
  }

  // Apply label angle rotation. Graph-aligned labels add the camera angle so the
  // whole label orbits the node in lockstep with the frame-pass edge distance.
  float labelAngle = a_labelAngle - labelRotation * u_cameraAngle;
  float la_c = cos(labelAngle);
  float la_s = sin(labelAngle);
  mat2 labelRotMat = mat2(la_c, -la_s, la_s, la_c);
  charPixelPos = labelRotMat * charPixelPos;

  // Snap node center to pixel grid so label/backdrop/attachment move as a unit
  vec2 nodeScreen = vec2(
    (anchorClip.x + 1.0) * u_resolution.x,
    (1.0 - anchorClip.y) * u_resolution.y
  ) * 0.5;
  charPixelPos += (round(nodeScreen) - nodeScreen) * u_labelPixelSnapping;

  // Convert to NDC (flip Y: screen Y-down -> clip Y-up)
  vec2 ndcOffset = vec2(charPixelPos.x, -charPixelPos.y) * 2.0 / u_resolution;
  gl_Position = vec4(anchorClip.xy + ndcOffset, 0.0, 1.0);

  // -------------------------------------------------------------------------
  // Step 5: Texture coordinates
  // -------------------------------------------------------------------------
  v_texCoord = (a_texCoords.xy + cornerOffset * a_texCoords.zw) / u_atlasSize;

  // -------------------------------------------------------------------------
  // Step 6: Pass color
  // -------------------------------------------------------------------------
  v_color = a_color;
  v_color.a *= bias;
}
`);return n}function Tc(){var r=`#version 300 es
precision highp float;

in vec2 v_texCoord;
in vec4 v_color;
in float v_fontScale;

uniform sampler2D u_atlas;
uniform float u_gamma;
uniform float u_sdfBuffer;
uniform float u_pixelRatio;

// Fragment output (single target - picking handled via separate pass)
out vec4 fragColor;

void main() {
  #ifdef PICKING_MODE
    // Labels are not pickable - discard all fragments in picking mode
    fragColor = vec4(0.0);
    discard;
  #else
    // Sample SDF value from atlas (high = inside glyph, low = outside)
    float sdfValue = texture(u_atlas, v_texCoord).a;

    // Edge threshold: 1.0 - cutoff = 0.75 for default cutoff=0.25
    // This is where the glyph edge is located in the SDF
    float edgeThreshold = 1.0 - u_sdfBuffer;

    // Gamma controls the anti-aliasing band width.
    // Scale inversely with font scale so small labels get a wider AA band
    // (smoother) and large labels get a tighter band (sharper).
    float gamma = u_gamma / (u_pixelRatio * v_fontScale);

    // Pure gamma-based anti-aliasing using smoothstep
    // The AA band extends from (threshold - gamma) to (threshold + gamma)
    float alpha = smoothstep(edgeThreshold - gamma, edgeThreshold + gamma, sdfValue);

    // Premultiplied alpha output for correct blending
    float finalAlpha = v_color.a * alpha;
    fragColor = vec4(v_color.rgb * finalAlpha, finalAlpha);
  #endif
}
`;return r}function Sc(){return["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_pixelRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_zoomLabelSizeRatio","u_labelPixelSnapping"]}function Ec(){return{vertexShader:_c(),fragmentShader:Tc(),uniforms:Sc()}}function wc(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:Fn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Ec(),c=(function(h){function g(v,_,b){var f,y,m,p;if(Te(this,g),p=Xe(this,g,[v,_,b]),F(p,"atlasTexture",null),F(p,"atlasNeedsUpdate",!1),F(p,"labelGlyphCache",new Map),p.atlasFontSize=xt.fontSize*fa(),p.atlasManager=new ln({fontSize:p.atlasFontSize}),p.gamma=.025,p.sdfBuffer=xt.cutoff,p.atlasTexture=v.createTexture(),!p.atlasTexture)throw new Error("NodeLabelProgram: failed to create atlas texture");v.bindTexture(v.TEXTURE_2D,p.atlasTexture),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_WRAP_S,v.CLAMP_TO_EDGE),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_WRAP_T,v.CLAMP_TO_EDGE),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_MIN_FILTER,v.LINEAR),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_MAG_FILTER,v.LINEAR),v.bindTexture(v.TEXTURE_2D,null),p.atlasManager.on(ln.ATLAS_UPDATED_EVENT,function(){p.atlasNeedsUpdate=!0});var x={family:((f=o.font)===null||f===void 0?void 0:f.family)||"sans-serif",weight:((y=o.font)===null||y===void 0?void 0:y.weight)||"normal",style:((m=o.font)===null||m===void 0?void 0:m.style)||"normal"};return p.defaultFontKey=p.atlasManager.registerFont(x),p}return Ye(g,h),Se(g,[{key:"getDefinition",value:function(){var _=WebGL2RenderingContext,b=_.FLOAT,f=_.UNSIGNED_BYTE,y=_.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d.vertexShader,FRAGMENT_SHADER_SOURCE:d.fragmentShader,METHOD:y,UNIFORMS:d.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:b},{name:"a_charOffset",size:2,type:b},{name:"a_charSize",size:2,type:b},{name:"a_texCoords",size:4,type:b},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_margin",size:1,type:b},{name:"a_positionMode",size:1,type:b},{name:"a_labelWidth",size:1,type:b},{name:"a_labelHeight",size:1,type:b},{name:"a_verticalCenter",size:1,type:b},{name:"a_textHeight",size:1,type:b},{name:"a_labelAngle",size:1,type:b}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:b}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(_,b){if(b.hidden||!b.text){this.labelGlyphCache.delete(_);return}var f=b.text,y=b.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(f,y);var m=[],p=[],x=0,T=0,E=0,A=$(f),C;try{for(A.s();!(C=A.n()).done;){var R=C.value,z=R.codePointAt(0);if(z===void 0){m.push(void 0),p.push(x);continue}var k=this.atlasManager.getGlyph(z,y);m.push(k),p.push(x),k&&(x+=k.advance,T=Math.max(T,k.bearingY),E=Math.max(E,k.atlasHeight-k.bearingY))}}catch(S){A.e(S)}finally{A.f()}this.labelGlyphCache.set(_,{glyphs:m,xOffsets:p,totalWidth:x,totalHeight:T+E,verticalCenterOffset:(T-E)/2})}},{key:"processCharacter",value:function(_,b,f,y){var m=this.floats,p=this.STRIDE,x=_*p,T=this.labelGlyphCache.get(b.parentKey);if(!T||!T.glyphs[y]){for(var E=0;E<p;E++)m[x+E]=0;return}var A=T.glyphs[y],C=T.xOffsets[y],R=b.size/this.atlasFontSize,z=yt(b.color),k=x;m[k++]=b.nodeIndex,m[k++]=(C+A.bearingX)*R,m[k++]=-A.bearingY*R,m[k++]=A.atlasWidth*R,m[k++]=A.atlasHeight*R,m[k++]=A.atlasX,m[k++]=A.atlasY,m[k++]=A.atlasWidth,m[k++]=A.atlasHeight,m[k++]=z,m[k++]=b.margin,m[k++]=Rn[b.position],m[k++]=T.totalWidth*R,m[k++]=b.size,m[k++]=T.verticalCenterOffset*R,m[k++]=T.totalHeight*R,m[k++]=b.labelAngle}},{key:"processLabel",value:function(_,b,f){return this.prepareLabelGlyphs(_,f),qe(g,"processLabel",this)([_,b,f])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var _=this.normalProgram.gl,b=this.atlasManager.getTextures();if(b.length!==0){var f=b[0];_.bindTexture(_.TEXTURE_2D,this.atlasTexture),_.texImage2D(_.TEXTURE_2D,0,_.RGBA,f.width,f.height,0,_.RGBA,_.UNSIGNED_BYTE,f.data),_.bindTexture(_.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(_,b){var f=b.gl,y=b.uniformLocations;f.uniformMatrix3fv(y.u_matrix,!1,_.matrix),f.uniform1f(y.u_sizeRatio,_.sizeRatio),f.uniform1f(y.u_correctionRatio,_.correctionRatio),f.uniform1f(y.u_cameraAngle,_.cameraAngle),f.uniform2f(y.u_resolution,_.width*_.pixelRatio,_.height*_.pixelRatio);var m=this.atlasManager.getTextures();m.length>0?f.uniform2f(y.u_atlasSize,m[0].width,m[0].height):f.uniform2f(y.u_atlasSize,1,1),f.activeTexture(f.TEXTURE0),f.bindTexture(f.TEXTURE_2D,this.atlasTexture),f.uniform1i(y.u_atlas,0),y.u_nodeDataTexture!==void 0&&f.uniform1i(y.u_nodeDataTexture,_.nodeDataTextureUnit),y.u_nodeDataTextureWidth!==void 0&&f.uniform1i(y.u_nodeDataTextureWidth,_.nodeDataTextureWidth),f.uniform1i(y.u_nodeFrameTexture,_.nodeFrameTextureUnit),f.uniform1i(y.u_nodeFrameTextureWidth,_.nodeFrameTextureWidth),f.uniform1f(y.u_gamma,this.gamma),f.uniform1f(y.u_sdfBuffer,this.sdfBuffer),f.uniform1f(y.u_pixelRatio,_.pixelRatio),f.uniform1f(y.u_zoomLabelSizeRatio,1/g.zoomToLabelSizeRatioFunction(_.zoomRatio)),f.uniform1f(y.u_labelPixelSnapping,_.labelPixelSnapping)}},{key:"renderProgram",value:function(_,b){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),qe(g,"renderProgram",this)([_,b])}},{key:"registerFont",value:function(_){var b=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",f=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:_,weight:b,style:f})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"measureLabel",value:function(_,b,f){var y=f||this.defaultFontKey;this.atlasManager.ensureGlyphs(_,y),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var m=0,p=0,x=0,T=$(_),E;try{for(T.s();!(E=T.n()).done;){var A=E.value,C=A.codePointAt(0);if(C!==void 0){var R=this.atlasManager.getGlyph(C,y);R&&(m+=R.advance,p=Math.max(p,R.bearingY),x=Math.max(x,R.atlasHeight-R.bearingY))}}}catch(k){T.e(k)}finally{T.f()}var z=b/this.atlasFontSize;return{width:m*z,height:b,textHeight:(p+x)*z}}},{key:"ensureGlyphsReady",value:function(_,b){var f=b||this.defaultFontKey,y=$(_),m;try{for(y.s();!(m=y.n()).done;){var p=m.value;this.atlasManager.ensureGlyphs(p,f)}}catch(x){y.e(x)}finally{y.f()}this.atlasManager.flush()}},{key:"kill",value:function(){var _=this.normalProgram.gl;this.atlasTexture&&(_.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),qe(g,"kill",this)([])}}])})(As);return F(c,"labelMargin",l),F(c,"zoomToLabelSizeRatioFunction",u),new c(r,n,t)}var Ac=`#version 300 es
precision highp float;

in float v_edgeDist;

// R32F target: only the .r channel is stored.
out vec4 fragColor;

void main() {
  fragColor = vec4(v_edgeDist, 0.0, 0.0, 0.0);
}
`;function Rc(r,n,t){var e=Ba(r),a=Nn(r).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),i=Zd(r,t),s=i.code,o=i.multiShape,l=pn(r,n),u=Object.keys(l.specs).map(function(v){return"float v_".concat(v,";")}).join(`
`),d=sn(l,{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments,g=`#version 300 es
precision highp float;

uniform float u_cameraAngle;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform float u_frameTextureWidth;
uniform float u_frameTextureHeight;
uniform sampler2D u_layerAttributeTexture;
uniform int u_layerAttributeTextureWidth;
uniform int u_layerAttributeTexelsPerNode;
`.concat(a,`

in float a_nodeIndex;     // node-data texture index (also the target frame texel)
in float a_positionMode;  // 0=right 1=left 2=above 3=below 4=over
in float a_labelAngle;    // intrinsic label angle (radians)

out float v_edgeDist;

// Shape attributes (plain globals: this pass is vertex-only)
`).concat(u,`

`).concat(At,`
`).concat(Vt,`
`).concat(e,`
`).concat(s,`
`).concat(Ts,`

void main() {
  int nodeIdx = int(a_nodeIndex);
`).concat(c,`
`).concat(h,`
  `).concat(o?`// Multi-shape: the shape id lives in the node-data texture's .w channel:
  g_shapeId = int(readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx).w);`:"// Single-shape mode, shape id not needed",`

  // Per-node rotation alignment (0 = viewport, 1 = graph).
  vec4 nodeFlags = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, nodeIdx);
  float nodeRotation = nodeFlags.r;
  float labelRotation = nodeFlags.g;

  // Effective angle: intrinsic (style-given) plus the camera angle when the label
  // is graph-aligned. The companions place the box at this same angle.
  float effectiveAngle = a_labelAngle - labelRotation * u_cameraAngle;

  // The "over" mode (4) sits on the node center, so it has no edge distance.
  float edgeDist = 0.0;
  if (a_positionMode < 4.0) {
    vec2 screenDir = getLabelDirection(a_positionMode);
    // Rotate by the effective label angle. Inlined rather than via rotate2D()
    // because the shape SDFs (getShapeGLSLForShapes) already define that helper
    // for multi-shape programs, and redefining it would be a GLSL error.
    float ea_c = cos(effectiveAngle);
    float ea_s = sin(effectiveAngle);
    vec2 rotatedScreenDir = mat2(ea_c, -ea_s, ea_s, ea_c) * screenDir;
    // Screen (Y-down) -> SDF (Y-up).
    vec2 sdfDir = vec2(rotatedScreenDir.x, -rotatedScreenDir.y);
    // Counter-rotate into the shape's local frame for graph-aligned nodes, so the
    // boundary is queried against the shape's actual on-screen orientation.
    float nodeCa = -u_cameraAngle * nodeRotation;
    float nc = cos(nodeCa), ns = sin(nodeCa);
    sdfDir = mat2(nc, -ns, ns, nc) * sdfDir;
    edgeDist = findEdgeDistance(sdfDir, 1.0);
  }
  v_edgeDist = edgeDist;

  // Scatter to this node's texel center in the frame texture.
  float x = mod(a_nodeIndex, u_frameTextureWidth);
  float y = floor(a_nodeIndex / u_frameTextureWidth);
  vec2 ndc = (vec2(x, y) + 0.5) / vec2(u_frameTextureWidth, u_frameTextureHeight) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`);return g}var Rs=(function(){function r(n,t){Te(this,r),F(this,"uniformLocations",{});var e=t.shapes,a=t.layers,i=t.shapeGlobalIds;if(e.length===0)throw new Error("NodeLabelFramePass: at least one shape must be provided");this.gl=n,this.shapeUniforms=Nn(e),this.hasAttributeData=Object.keys(pn(e,a).offsets).length>0,this.vertexShader=za(n,Rc(e,a,i)),this.fragmentShader=Ma(n,Ac),this.program=Wa(n,[this.vertexShader,this.fragmentShader]);var s=["u_cameraAngle","u_nodeDataTexture","u_nodeDataTextureWidth","u_frameTextureWidth","u_frameTextureHeight","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"].concat(oe(this.shapeUniforms.map(function(f){return f.name}))),o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;this.uniformLocations[u]=n.getUniformLocation(this.program,u)}}catch(f){o.e(f)}finally{o.f()}var d=r.FLOATS_PER_POINT*4;this.vao=n.createVertexArray(),this.buffer=n.createBuffer(),n.bindVertexArray(this.vao),n.bindBuffer(n.ARRAY_BUFFER,this.buffer);var c=$([["a_nodeIndex",0],["a_positionMode",4],["a_labelAngle",8]]),h;try{for(c.s();!(h=c.n()).done;){var g=ze(h.value,2),v=g[0],_=g[1],b=n.getAttribLocation(this.program,v);b>=0&&(n.enableVertexAttribArray(b),n.vertexAttribPointer(b,1,n.FLOAT,!1,d,_))}}catch(f){c.e(f)}finally{c.f()}n.bindVertexArray(null)}return Se(r,[{key:"run",value:function(t,e,a,i,s){if(e!==0){var o=this.gl;o.useProgram(this.program),o.bindVertexArray(this.vao),o.bindBuffer(o.ARRAY_BUFFER,this.buffer),o.bufferData(o.ARRAY_BUFFER,t.subarray(0,e*r.FLOATS_PER_POINT),o.DYNAMIC_DRAW);var l=this.uniformLocations;o.uniform1f(l.u_cameraAngle,i.cameraAngle),o.uniform1i(l.u_nodeDataTexture,i.nodeDataTextureUnit),o.uniform1i(l.u_nodeDataTextureWidth,i.nodeDataTextureWidth),o.uniform1f(l.u_frameTextureWidth,a.getTextureWidth()),o.uniform1f(l.u_frameTextureHeight,a.getTextureHeight()),this.hasAttributeData&&s&&(s.bind(Pt),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,Pt),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.shapeUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;ja(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}a.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,e),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteBuffer(this.buffer),t.deleteVertexArray(this.vao)}}])})();F(Rs,"FLOATS_PER_POINT",3);function Dc(r,n,t,e,a){var i,s=e.label,o=s===void 0?{}:s,l=e.shapes;if(l.length===0)throw new Error("createNodeProgram: at least one shape must be provided in 'shapes'");var u={},d=[],c;l.forEach(function(E,A){var C=Ud(E);A===0&&(c=C),u[E.name]=A,d[A]=ir(C)});var h=oe(e.layers),g=Ii({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:a}),v=wc(r,null,t,{label:o}),_=gc(r,null,t,{shapes:l,layers:h,getAttributeTexture:function(){return T.getAttributeTexture()},label:o,shapeGlobalIds:l.length>1?d:void 0}),b=mc(r,n,t,{label:o}),f=e.labelAttachments&&Object.keys(e.labelAttachments).length>0?ic(r,null,t,{label:o}):null,y=new Rs(r,{shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0}),m=Tr(l,h),p=ct(m),x=(i=(function(E){function A(C,R,z){var k;Te(this,A),k=Xe(this,A,[C,R,z]),F(k,"layerLifecycles",new Map),F(k,"layersNeedingRegeneration",new Set),F(k,"attrDescriptors",[]),k._pickingBuffer=R;var S=x.layerTextures.get(C);S||(S=new yr(C,p),x.layerTextures.set(C,S)),k.layerAttributeTexture=S;var N=x.textureRefCounts.get(C)||0;x.textureRefCounts.set(C,N+1),k.packedAttributeData=new Float32Array(p.floatsPerItem),h.forEach(function(I,w){if(I.lifecycle){var P={gl:C,renderer:{refresh:function(){return z.refresh()}},getUniformLocation:function(H){return C.getUniformLocation(k.normalProgram.program,H)},requestShaderRegeneration:function(){k.layersNeedingRegeneration.add(w)},requestRefresh:function(){z.refresh()}},L=I.lifecycle(P);k.layerLifecycles.set(w,L)}}),k.layerLifecycles.forEach(function(I){var w;(w=I.init)===null||w===void 0||w.call(I)});var M=new Map;return k.layerLifecycles.forEach(function(I,w){I.getAttributeData&&M.set(w,I)}),k.attrDescriptors=xr(m,p,M),k}return Ye(A,E),Se(A,[{key:"getDefinition",value:function(){var R=WebGL2RenderingContext,z=R.FLOAT,k=R.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:g.vertexShader,FRAGMENT_SHADER_SOURCE:g.fragmentShader,METHOD:k,UNIFORMS:g.uniforms,ATTRIBUTES:g.attributes,CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:z}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"maybeRegenerateShaders",value:function(){var R=this;if(this.layersNeedingRegeneration.size!==0){h=h.map(function(w,P){if(R.layersNeedingRegeneration.has(P)){var L=R.layerLifecycles.get(P);if(L!=null&&L.regenerate){var W=L.regenerate();return K(K({},W),{},{lifecycle:w.lifecycle})}}return w}),this.layersNeedingRegeneration.clear(),g=Ii({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:this.renderer.getSetting("antialiasNodes")});var z=this.normalProgram.gl,k=this.normalProgram,S=k.program,N=k.buffer,M=k.vertexShader,I=k.fragmentShader;z.deleteProgram(S),z.deleteBuffer(N),z.deleteShader(M),z.deleteShader(I),this.normalProgram=this.getProgramInfo("normal",z,g.vertexShader,g.fragmentShader,this._pickingBuffer)}}},{key:"getAttributeTexture",value:function(){return this.layerAttributeTexture}},{key:"uploadLayerTexture",value:function(){this.layerAttributeTexture.upload()}},{key:"process",value:function(R,z,k,S){var N=z*this.STRIDE;if(k.visibility==="hidden"){for(var M=N+this.STRIDE;N<M;N++)this.floats[N]=0;this.floats[z*this.STRIDE]=Es;return}this.processVisibleItem(dr(R),N,k,S)}},{key:"processVisibleItem",value:function(R,z,k,S){var N,M=this.floats,I=this.ints;if(M[z++]=S,I[z++]=R,M[z++]=(N=k.opacity)!==null&&N!==void 0?N:1,p.floatsPerItem!==0){var w=this.packedAttributeData;_r(this.attrDescriptors,k,w,k.color,this.layerLifecycles,0),this.layerAttributeTexture.updateAllAttributesAtRow(S,w)}}},{key:"setUniforms",value:function(R,z){var k=this,S=z.gl,N=z.uniformLocations;N.u_matrix&&S.uniformMatrix3fv(N.u_matrix,!1,R.matrix),N.u_sizeRatio&&S.uniform1f(N.u_sizeRatio,R.sizeRatio),N.u_correctionRatio&&S.uniform1f(N.u_correctionRatio,R.correctionRatio),N.u_pickingPadding&&S.uniform1f(N.u_pickingPadding,R.nodePickingPadding),N.u_cameraAngle&&S.uniform1f(N.u_cameraAngle,R.cameraAngle),N.u_nodeDataTexture&&S.uniform1i(N.u_nodeDataTexture,R.nodeDataTextureUnit),N.u_nodeDataTextureWidth&&S.uniform1i(N.u_nodeDataTextureWidth,R.nodeDataTextureWidth),N.u_layerAttributeTexture&&(this.layerAttributeTexture.bind(Pt),S.uniform1i(N.u_layerAttributeTexture,Pt)),N.u_layerAttributeTextureWidth&&S.uniform1i(N.u_layerAttributeTextureWidth,this.layerAttributeTexture.getTextureWidth()),N.u_layerAttributeTexelsPerNode&&S.uniform1i(N.u_layerAttributeTexelsPerNode,this.layerAttributeTexture.getTexelsPerItem()),l.forEach(function(M){M.uniforms.forEach(function(I){k.setTypedUniform(I,z)})}),h.forEach(function(M){M.uniforms.forEach(function(I){k.setTypedUniform(I,z)})})}},{key:"render",value:function(R,z,k){this.maybeRegenerateShaders(),qe(A,"render",this)([R,z,k])}},{key:"renderProgram",value:function(R,z){var k=z.gl,S=z.program;k.useProgram(S),z===this.normalProgram&&this.layerLifecycles.forEach(function(N){var M;(M=N.beforeRender)===null||M===void 0||M.call(N)}),qe(A,"renderProgram",this)([R,z])}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(k){var S;(S=k.kill)===null||S===void 0||S.call(k)}),this.layerLifecycles.clear();var R=this.normalProgram.gl,z=(x.textureRefCounts.get(R)||1)-1;z<=0?(this.layerAttributeTexture.kill(),x.layerTextures.delete(R),x.textureRefCounts.delete(R)):x.textureRefCounts.set(R,z),qe(A,"kill",this)([])}}])})(Ft),F(i,"layerTextures",new WeakMap),F(i,"textureRefCounts",new WeakMap),i),T=new x(r,null,t);return{nodeProgram:T,labelProgram:v,backdropProgram:_,labelBackgroundProgram:b,attachmentProgram:f,framePass:y,shapeSlug:c,shapeNameToIndex:l.length>1?u:void 0,shapeGlobalIds:l.length>1?d:void 0}}var It=6;function Gn(r){var n=r.offsets,t=r.specs,e=r.floatsPerItem,a=Object.keys(n);if(a.length===0||e===0)return{uniformDeclarations:"",uniformNames:[],vertexVaryingDeclarations:"",fragmentVaryingDeclarations:"",fetchCode:"",varyingAssignments:""};var i=`
uniform sampler2D u_edgeAttributeTexture;
uniform int u_edgeAttributeTextureWidth;
uniform int u_edgeAttributeTexelsPerEdge;`,s=["u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"],o=a.map(function(g){var v=t[g].size===1?"float":"vec".concat(t[g].size);return"".concat(v," v_").concat(g,";")}),l=o.map(function(g){return"out ".concat(g)}).join(`
`),u=o.map(function(g){return"in ".concat(g)}).join(`
`),d=sn(r,{varPrefix:"attr",baseTexelExpr:"edgeIdx * u_edgeAttributeTexelsPerEdge",textureWidthUniform:"u_edgeAttributeTextureWidth",textureSamplerUniform:"u_edgeAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments;return{uniformDeclarations:i,uniformNames:s,vertexVaryingDeclarations:l,fragmentVaryingDeclarations:u,fetchCode:c,varyingAssignments:h}}function Cc(r){return`
float findSourceClampT_`.concat(r,`(vec2 source, float sourceSize, int sourceShapeId, float sourceRotateAlign, vec2 target, float margin) {
  float lo = 0.0, hi = 0.5;
  float nodeExtent = sourceSize * u_correctionRatio / u_sizeRatio * 2.0;
  float effectiveSize = 1.0 - u_correctionRatio / nodeExtent;

  // Counter-rotate the query point so viewport-aligned nodes (rotateAlign=0) are
  // clamped against their on-screen orientation; graph-aligned nodes skip it.
  float ca = u_cameraAngle * (1.0 - sourceRotateAlign);
  float rc = cos(ca), rs = sin(ca);
  mat2 rot = mat2(rc, -rs, rs, rc);

  for (int i = 0; i < 12; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 pos = path_`).concat(r,`_position(mid, source, target);
    vec2 localPos = rot * ((pos - source) / nodeExtent);
    float sdf = querySDF(sourceShapeId, localPos, effectiveSize);
    if (sdf < 0.0) lo = mid;
    else hi = mid;
  }

  float pathLen = path_`).concat(r,`_length(source, target);
  float marginT = (margin * u_correctionRatio / u_sizeRatio) / pathLen;
  return (lo + hi) * 0.5 + marginT;
}
`)}function kc(r){return`
float findTargetClampT_`.concat(r,`(vec2 source, vec2 target, float targetSize, int targetShapeId, float targetRotateAlign, float margin) {
  float lo = 0.5, hi = 1.0;
  float nodeExtent = targetSize * u_correctionRatio / u_sizeRatio * 2.0;
  float effectiveSize = 1.0 - u_correctionRatio / nodeExtent;

  // See findSourceClampT_ for the rotation rationale.
  float ca = u_cameraAngle * (1.0 - targetRotateAlign);
  float rc = cos(ca), rs = sin(ca);
  mat2 rot = mat2(rc, -rs, rs, rc);

  for (int i = 0; i < 12; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 pos = path_`).concat(r,`_position(mid, source, target);
    vec2 localPos = rot * ((pos - target) / nodeExtent);
    float sdf = querySDF(targetShapeId, localPos, effectiveSize);
    if (sdf < 0.0) hi = mid;
    else lo = mid;
  }

  float pathLen = path_`).concat(r,`_length(source, target);
  float marginT = (margin * u_correctionRatio / u_sizeRatio) / pathLen;
  return (lo + hi) * 0.5 - marginT;
}
`)}function Ds(r){return`
// Auto-generated numerical tangent (from position via finite differences)
vec2 path_`.concat(r,`_tangent(float t, vec2 source, vec2 target) {
  float epsilon = 0.001;
  float t1 = max(0.0, t - epsilon);
  float t2 = min(1.0, t + epsilon);
  vec2 p1 = path_`).concat(r,`_position(t1, source, target);
  vec2 p2 = path_`).concat(r,`_position(t2, source, target);
  return normalize(p2 - p1);
}

// Auto-generated normal (perpendicular to tangent)
vec2 path_`).concat(r,`_normal(float t, vec2 source, vec2 target) {
  vec2 tangent = path_`).concat(r,`_tangent(t, source, target);
  return vec2(-tangent.y, tangent.x);
}
`)}function Lc(r){return`
// Auto-generated path length (samples position 16 times)
float path_`.concat(r,`_length(vec2 source, vec2 target) {
  float len = 0.0;
  vec2 prev = path_`).concat(r,`_position(0.0, source, target);
  for (int i = 1; i <= 16; i++) {
    float t = float(i) / 16.0;
    vec2 curr = path_`).concat(r,`_position(t, source, target);
    len += length(curr - prev);
    prev = curr;
  }
  return len;
}
`)}function Pc(r){return`
// Auto-generated closest_t (coarse sample + ternary search)
float path_`.concat(r,`_closest_t(vec2 p, vec2 source, vec2 target) {
  // Coarse search: find best among 10 samples
  float bestT = 0.0;
  float bestDist = 1e10;
  for (int i = 0; i <= 10; i++) {
    float t = float(i) / 10.0;
    vec2 pos = path_`).concat(r,`_position(t, source, target);
    float d = length(p - pos);
    if (d < bestDist) {
      bestDist = d;
      bestT = t;
    }
  }

  // Refine with ternary search
  float lo = max(0.0, bestT - 0.1);
  float hi = min(1.0, bestT + 0.1);
  for (int i = 0; i < 10; i++) {
    float mid1 = lo + (hi - lo) / 3.0;
    float mid2 = hi - (hi - lo) / 3.0;
    float d1 = length(p - path_`).concat(r,`_position(mid1, source, target));
    float d2 = length(p - path_`).concat(r,`_position(mid2, source, target));
    if (d1 < d2) {
      hi = mid2;
    } else {
      lo = mid1;
    }
  }
  return (lo + hi) * 0.5;
}
`)}function Ic(r){return`
// Auto-generated signed distance (via closest_t + normal)
float path_`.concat(r,`_distance(vec2 p, vec2 source, vec2 target) {
  float closestT = path_`).concat(r,`_closest_t(p, source, target);
  vec2 closest = path_`).concat(r,`_position(closestT, source, target);
  vec2 diff = p - closest;
  float dist = length(diff);
  if (dist < 0.0001) return 0.0;

  // Get normal at closest point
  vec2 normal = path_`).concat(r,`_normal(closestT, source, target);
  return dist * sign(dot(diff, normal));
}
`)}function Fc(r){return`
// Auto-generated t_at_distance (binary search)
float path_`.concat(r,`_t_at_distance(float targetDist, vec2 source, vec2 target) {
  if (targetDist <= 0.0) return 0.0;

  float totalLen = path_`).concat(r,`_length(source, target);
  if (targetDist >= totalLen) return 1.0;

  // Binary search for t
  float lo = 0.0, hi = 1.0;
  for (int i = 0; i < 12; i++) {
    float mid = (lo + hi) * 0.5;

    // Compute arc length from 0 to mid
    float arcLen = 0.0;
    vec2 prev = path_`).concat(r,`_position(0.0, source, target);
    for (int j = 1; j <= 8; j++) {
      float t = mid * float(j) / 8.0;
      vec2 curr = path_`).concat(r,`_position(t, source, target);
      arcLen += length(curr - prev);
      prev = curr;
    }

    if (arcLen < targetDist) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) * 0.5;
}
`)}function Xn(r,n){var t=new RegExp("\\b(float|vec[234]|void|int|bool)\\s+".concat(n,"\\s*\\("));return t.test(r)}function Cs(r,n){var t=[];return Xn(n,"path_".concat(r,"_length"))||t.push(Lc(r)),Xn(n,"path_".concat(r,"_closest_t"))||t.push(Pc(r)),Xn(n,"path_".concat(r,"_distance"))||t.push(Ic(r)),Xn(n,"path_".concat(r,"_t_at_distance"))||t.push(Fc(r)),t.length>0?`
// ============================================================================
// Auto-generated fallback functions (path only provided position)
// ============================================================================
`.concat(t.join(`
`)):""}function ks(r){var n,t,e,a=r.paths,i=r.layers,s=(n=r.extremities)!==null&&n!==void 0?n:[];if(a.length===0)throw new Error("At least one path is required in 'paths'");if(i.length===0)throw new Error("At least one layer is required in 'layers'");var o=(t=r.defaultHead)!==null&&t!==void 0?t:"none",l=(e=r.defaultTail)!==null&&e!==void 0?e:"none";return{paths:a,extremities:s,layers:i,path:a[0],layer:i[0],defaultHead:o,defaultTail:l}}var Ls=WebGL2RenderingContext,Cn=Ls.FLOAT,Gi=Ls.UNSIGNED_BYTE;function Nc(r,n,t){var e=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"]),a=new Set(e);return r.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),n.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),t.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),Array.from(a)}function $a(r){var n=new Set,t=[],e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;n.has(i.name)||(n.add(i.name),t.push("// Path: ".concat(i.name)),t.push(i.glsl),t.push(Ds(i.name)),t.push(Cs(i.name,i.glsl)))}}catch(s){e.e(s)}finally{e.f()}return t.join(`

`)}function Gc(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push("// Extremity: ".concat(a.name)),n.push(a.glsl)}}catch(i){t.e(i)}finally{t.f()}return n.join(`

`)}var zc=[{queryName:"queryPathPosition",pathFunc:"position",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathTangent",pathFunc:"tangent",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathNormal",pathFunc:"normal",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathLength",pathFunc:"length",returnType:"float",params:"vec2 source, vec2 target",args:"source, target"},{queryName:"queryPathClosestT",pathFunc:"closest_t",returnType:"float",params:"vec2 p, vec2 source, vec2 target",args:"p, source, target"}];function Mc(r,n){var t=n.queryName,e=n.pathFunc,a=n.returnType,i=n.params,s=n.args;if(r.length===1)return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
}`);var o=r.map(function(l,u){return"    case ".concat(u,": return path_").concat(l.name,"_").concat(e,"(").concat(s,");")}).join(`
`);return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  switch (pathId) {
`).concat(o,`
    default: return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
  }
}`)}function Va(r){return zc.map(function(n){return Mc(r,n)}).join(`

`)}function Wc(r){if(r.length===1)return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  return extremity_`.concat(r[0].name,`(uv, lengthRatio, widthRatio);
}`);var n=r.map(function(t,e){return"    case ".concat(e,": return extremity_").concat(t.name,"(uv, lengthRatio, widthRatio);")}).join(`
`);return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  switch (extremityId) {
`.concat(n,`
    default: return extremity_`).concat(r[0].name,`(uv, lengthRatio, widthRatio);
  }
}`)}function Bc(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push(Cc(a.name)),n.push(kc(a.name))}}catch(o){t.e(o)}finally{t.f()}if(r.length===1)n.push(`
float queryFindSourceClampT(int pathId, vec2 source, float sourceSize, int sourceShapeId, float sourceRotateAlign, vec2 target, float margin) {
  return findSourceClampT_`.concat(r[0].name,`(source, sourceSize, sourceShapeId, sourceRotateAlign, target, margin);
}

float queryFindTargetClampT(int pathId, vec2 source, vec2 target, float targetSize, int targetShapeId, float targetRotateAlign, float margin) {
  return findTargetClampT_`).concat(r[0].name,`(source, target, targetSize, targetShapeId, targetRotateAlign, margin);
}`));else{var i=r.map(function(o,l){return"    case ".concat(l,": return findSourceClampT_").concat(o.name,"(source, sourceSize, sourceShapeId, sourceRotateAlign, target, margin);")}).join(`
`),s=r.map(function(o,l){return"    case ".concat(l,": return findTargetClampT_").concat(o.name,"(source, target, targetSize, targetShapeId, targetRotateAlign, margin);")}).join(`
`);n.push(`
float queryFindSourceClampT(int pathId, vec2 source, float sourceSize, int sourceShapeId, float sourceRotateAlign, vec2 target, float margin) {
  switch (pathId) {
`.concat(i,`
    default: return findSourceClampT_`).concat(r[0].name,`(source, sourceSize, sourceShapeId, sourceRotateAlign, target, margin);
  }
}

float queryFindTargetClampT(int pathId, vec2 source, vec2 target, float targetSize, int targetShapeId, float targetRotateAlign, float margin) {
  switch (pathId) {
`).concat(s,`
    default: return findTargetClampT_`).concat(r[0].name,`(source, target, targetSize, targetShapeId, targetRotateAlign, margin);
  }
}`))}return n.join(`

`)}function Oc(r,n,t,e,a){var i=ct([].concat(oe(r),oe(t))),s=Gn(i),o=pn(e,a),l=Object.keys(o.offsets),u=function(E){var A=o.specs[E].size;return A===1?"float":"vec".concat(A)},d=l.map(function(T){return"".concat(u(T)," v_source_").concat(T,`;
`).concat(u(T)," v_target_").concat(T,";")}).join(`
`),c=sn(o,{varPrefix:"srcNodeAttr",baseTexelExpr:"srcIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_source_"}),h=sn(o,{varPrefix:"tgtNodeAttr",baseTexelExpr:"tgtIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_target_"}),g=l.map(function(T){return"".concat(u(T)," g_").concat(T,";")}).join(`
`),v=l.map(function(T){return"  g_".concat(T," = v_source_").concat(T,";")}).join(`
`),_=l.map(function(T){return"  g_".concat(T," = v_target_").concat(T,";")}).join(`
`),b=new Set,f=[],y=function(E){b.has(E.name)||(b.add(E.name),f.push("uniform ".concat(E.type," ").concat(E.name,";")))};r.forEach(function(T){return T.uniforms.forEach(y)}),n.forEach(function(T){return T.uniforms.forEach(y)});var m=n.map(function(T){return Oe(T.widthFactor)}).join(", "),p=Math.max.apply(Math,oe(r.map(function(T){return T.minBodyLengthRatio||0}))),x=`#version 300 es

// Node and edge data textures
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_edgeDataTexture;
uniform int u_edgeDataTextureWidth;

// Edge attribute texture (for path-specific attributes like curvature)
`.concat(s.uniformDeclarations,`

// Node attribute texture (for node shape attributes)
uniform sampler2D u_layerAttributeTexture;
uniform int u_layerAttributeTextureWidth;
uniform int u_layerAttributeTexelsPerNode;

// Render params needed for clamping
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
uniform float u_minEdgeThickness;

// Edge-frame texture dimensions, for scattering each point to its texel
uniform float u_frameTextureWidth;
uniform float u_frameTextureHeight;

// Custom path/extremity uniforms
`).concat(f.join(`
`),`

// Path attribute varyings — assigned so path functions can read them as globals
`).concat(s.vertexVaryingDeclarations,`

// Node size varyings — read by path functions like loop
out float v_sourceNodeSize;
out float v_targetNodeSize;

// Node shape attributes per endpoint, and the ones querySDF reads
`).concat(d,`
`).concat(g,`

// Scattered output written to the edge-frame texel: [tStart, tEnd, straightenFactor, pathLength]
out vec4 v_clamp;

// Extremity width factor array (needed for extremityScale computation)
const float EXTREMITY_WIDTH_FACTORS[`).concat(n.length,"] = float[](").concat(m,`);

// Node-data fetch helpers (geometry texel + rotation-flags texel)
`).concat(At,`
`).concat(Vt,`

// Shape SDFs for node boundary clamping
`).concat(jd(),`
`).concat(Hd(new Set(l)),`

// Path functions
`).concat($a(r),`
`).concat(Va(r),`
`).concat(Bc(r),`

void main() {
  // One point per edge-data row; the row index is the edge-frame texel target.
  int edgeIdx = gl_VertexID;
  int texel0Idx = edgeIdx * 2;
  int texel1Idx = edgeIdx * 2 + 1;
  ivec2 edgeTexCoord0 = ivec2(texel0Idx % u_edgeDataTextureWidth, texel0Idx / u_edgeDataTextureWidth);
  ivec2 edgeTexCoord1 = ivec2(texel1Idx % u_edgeDataTextureWidth, texel1Idx / u_edgeDataTextureWidth);
  vec4 edgeData0 = texelFetch(u_edgeDataTexture, edgeTexCoord0, 0);
  vec4 edgeData1 = texelFetch(u_edgeDataTexture, edgeTexCoord1, 0);

  int srcIdx = int(edgeData0.x);
  int tgtIdx = int(edgeData0.y);
  float a_thickness = edgeData0.z;
  float a_headLengthRatio = edgeData1.x;
  float a_tailLengthRatio = edgeData1.y;
  int pathId = int(edgeData1.z);
  int extremityPacked = int(edgeData1.w);
  int headId = extremityPacked >> 4;
  int tailId = extremityPacked & 15;

  // Fetch path/layer attributes and assign to path-function globals
`).concat(s.fetchCode,`
`).concat(s.varyingAssignments,`

  // Fetch node shape attributes for both endpoints
`).concat(c.fetchCode,`
`).concat(c.varyingAssignments,`
`).concat(h.fetchCode,`
`).concat(h.varyingAssignments,`

  // Fetch node geometry (texel 0) and rotation flags (texel 1).
  vec4 srcNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  vec4 tgtNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);

  vec2 a_source = srcNodeData.xy;
  vec2 a_target = tgtNodeData.xy;
  float a_sourceSize = srcNodeData.z;
  float a_targetSize = tgtNodeData.z;
  float a_sourceShapeId = srcNodeData.w;
  float a_targetShapeId = tgtNodeData.w;
  // Per-node rotation alignment (0 = viewport, 1 = graph), for boundary clamping.
  float a_sourceRotateAlign = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx).r;
  float a_targetRotateAlign = readNodeFlags(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx).r;

  v_sourceNodeSize = a_sourceSize;
  v_targetNodeSize = a_targetSize;

  float headLengthRatio = a_headLengthRatio;
  float tailLengthRatio = a_tailLengthRatio;
  float headWidthFactor = EXTREMITY_WIDTH_FACTORS[headId];
  float tailWidthFactor = EXTREMITY_WIDTH_FACTORS[tailId];
  float minBodyLengthRatio = `).concat(Oe(p),`;

  // Thickness in WebGL units (needed to compute clamping margin and extremity lengths)
  float pixelsThickness = max(a_thickness, u_minEdgeThickness * u_sizeRatio);
  float webGLThickness = pixelsThickness * u_correctionRatio / u_sizeRatio;

  // SDF clamping: find where the edge body meets the node boundaries. Always
  // searched (ungated) so labels get a true boundary clamp; the body re-applies
  // its extremity gating in-shader.
`).concat(v,`
  float tStart = queryFindSourceClampT(pathId, a_source, a_sourceSize, int(a_sourceShapeId), a_sourceRotateAlign, a_target, 0.0);
`).concat(_,`
  float tEnd = queryFindTargetClampT(pathId, a_source, a_target, a_targetSize, int(a_targetShapeId), a_targetRotateAlign, 0.0);

  // straightenFactor (frame .z) is consumed only by the body, which runs to the
  // node center when an extremity is absent. Derive the straightening math from
  // these gated clamps — not the ungated boundary ones above — so it matches the
  // geometry it drives. The ungated tStart/tEnd remain what labels read.
  float bodyTStart = tailLengthRatio > 0.0 ? tStart : 0.0;
  float bodyTEnd = headLengthRatio > 0.0 ? tEnd : 1.0;

  // Path length and zone boundaries (needed for straightening check)
  float pathLength = queryPathLength(pathId, a_source, a_target);
  float visibleLength = pathLength * (bodyTEnd - bodyTStart);

  float headLength = headLengthRatio * webGLThickness;
  float tailLength = tailLengthRatio * webGLThickness;
  float minBodyLength = minBodyLengthRatio * webGLThickness;

  float totalNeededLength = headLength + tailLength + minBodyLength;
  float extremityScale = 1.0;
  if (totalNeededLength > visibleLength && totalNeededLength > 0.0001) {
    extremityScale = visibleLength / totalNeededLength;
    headLength *= extremityScale;
    tailLength *= extremityScale;
  }

  float headLengthT = pathLength > 0.0001 ? headLength / pathLength : 0.0;
  float tailLengthT = pathLength > 0.0001 ? tailLength / pathLength : 0.0;

  float tTailEnd = bodyTStart + tailLengthT;
  float tHeadStart = bodyTEnd - headLengthT;
  if (tTailEnd > tHeadStart) {
    float mid = (bodyTStart + bodyTEnd) * 0.5;
    tTailEnd = mid;
    tHeadStart = mid;
  }

  // Straighten factor: blend toward straight line when path twists in extremity zones
  float straightenFactor = 0.0;
  {
    float maxDeviation = 0.0;
    if (tailLengthT > 0.0001) {
      vec2 tailTang = queryPathTangent(pathId, tTailEnd, a_source, a_target);
      vec2 tailChord = queryPathPosition(pathId, bodyTStart, a_source, a_target)
                     - queryPathPosition(pathId, tTailEnd, a_source, a_target);
      float tailChordLen = length(tailChord);
      if (tailChordLen > 0.0001) {
        maxDeviation = max(maxDeviation, 1.0 - dot(-tailTang, tailChord / tailChordLen));
      }
    }
    if (headLengthT > 0.0001) {
      vec2 headTang = queryPathTangent(pathId, tHeadStart, a_source, a_target);
      vec2 headChord = queryPathPosition(pathId, bodyTEnd, a_source, a_target)
                     - queryPathPosition(pathId, tHeadStart, a_source, a_target);
      float headChordLen = length(headChord);
      if (headChordLen > 0.0001) {
        maxDeviation = max(maxDeviation, 1.0 - dot(headTang, headChord / headChordLen));
      }
    }
    straightenFactor = smoothstep(0.035, 0.5, maxDeviation);
  }

  // When straightening, blend the ungated tStart/tEnd (the label-facing clamps)
  // toward straight-line clamp positions.
  if (straightenFactor > 0.001) {
    if (tailLengthRatio > 0.0) {
`).concat(v,`
      float srcExtent = a_sourceSize * u_correctionRatio / u_sizeRatio * 2.0;
      float srcEffective = 1.0 - u_correctionRatio / srcExtent;
      float srcCa = u_cameraAngle * (1.0 - a_sourceRotateAlign);
      mat2 srcRot = mat2(cos(srcCa), -sin(srcCa), sin(srcCa), cos(srcCa));
      float lo = 0.0, hi = 0.5;
      for (int i = 0; i < 12; i++) {
        float mid = (lo + hi) * 0.5;
        vec2 pos = mix(a_source, a_target, mid);
        vec2 localPos = srcRot * ((pos - a_source) / srcExtent);
        float sdf = querySDF(int(a_sourceShapeId), localPos, srcEffective);
        if (sdf < 0.0) lo = mid; else hi = mid;
      }
      tStart = mix(tStart, (lo + hi) * 0.5, straightenFactor);
    }
    if (headLengthRatio > 0.0) {
`).concat(_,`
      float tgtExtent = a_targetSize * u_correctionRatio / u_sizeRatio * 2.0;
      float tgtEffective = 1.0 - u_correctionRatio / tgtExtent;
      float tgtCa = u_cameraAngle * (1.0 - a_targetRotateAlign);
      mat2 tgtRot = mat2(cos(tgtCa), -sin(tgtCa), sin(tgtCa), cos(tgtCa));
      float lo = 0.5, hi = 1.0;
      for (int i = 0; i < 12; i++) {
        float mid = (lo + hi) * 0.5;
        vec2 pos = mix(a_source, a_target, mid);
        vec2 localPos = tgtRot * ((pos - a_target) / tgtExtent);
        float sdf = querySDF(int(a_targetShapeId), localPos, tgtEffective);
        if (sdf < 0.0) hi = mid; else lo = mid;
      }
      tEnd = mix(tEnd, (lo + hi) * 0.5, straightenFactor);
    }
  }

  v_clamp = vec4(tStart, tEnd, straightenFactor, pathLength);

  // Scatter this point to its edge's texel center in the frame texture.
  float x = mod(float(edgeIdx), u_frameTextureWidth);
  float y = floor(float(edgeIdx) / u_frameTextureWidth);
  vec2 ndc = (vec2(x, y) + 0.5) / vec2(u_frameTextureWidth, u_frameTextureHeight) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`);return x}var Yn=0,zi=1,Kn=2;function Uc(r,n,t){var e=[];t&&(e.push([Yn,0,-1],[Yn,0,1]),e.push([Yn,1,-1],[Yn,1,1]));for(var a=0;a<=r;a++){var i=a/r;e.push([zi,i,-1],[zi,i,1])}return n&&(e.push([Kn,0,-1],[Kn,0,1]),e.push([Kn,1,-1],[Kn,1,1])),{data:e,attributes:[{name:"a_zone",size:1,type:Cn},{name:"a_zoneT",size:1,type:Cn},{name:"a_side",size:1,type:Cn}],verticesPerEdge:e.length}}function jc(r,n,t,e){var a=ct([].concat(oe(r),oe(t))),i=Gn(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture"]),o=new Set,l=[],u=function(f){!s.has(f.name)&&!o.has(f.name)&&(o.add(f.name),l.push("uniform ".concat(f.type," ").concat(f.name,";")))};r.forEach(function(b){return b.uniforms.forEach(u)}),n.forEach(function(b){return b.uniforms.forEach(u)}),t.forEach(function(b){return b.uniforms.forEach(u)});var d=e.map(function(b){var f=b.size===1?"float":"vec".concat(b.size);return"in ".concat(f," ").concat(b.name,";")}).join(`
`),c=n.map(function(b){return Oe(b.widthFactor)}).join(", "),h=Math.max.apply(Math,oe(r.map(function(b){return b.minBodyLengthRatio||0}))),g=t.some(function(b){return b.needsNodeColors}),v=r.some(function(b){return b.needsNodeSize}),_=`#version 300 es

// Constant attributes (per vertex)
`.concat(d,`

// Per-edge attributes
// Edge data (source/target indices, thickness, extremity ratios, path/extremity IDs)
// is fetched from edge data texture via edge index
in float a_edgeIndex;   // Index into edge data texture
in vec4 a_color;        // Edge color
in vec4 a_id;           // Edge ID for picking
in float a_opacity;     // Edge opacity

// Standard uniforms
uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_zoomRatio;
uniform float u_pixelRatio;
uniform float u_cameraAngle;
uniform float u_minEdgeThickness;
#ifdef PICKING_MODE
uniform float u_pickingPadding;
#endif
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_edgeDataTexture;
uniform int u_edgeDataTextureWidth;
uniform sampler2D u_edgeFrameTexture;
uniform int u_edgeFrameTextureWidth;

// Edge path attribute texture uniforms
`).concat(i.uniformDeclarations,`

// Custom uniforms
`).concat(l.join(`
`),`

// Standard varyings
out vec4 v_color;
out float v_opacity;
out vec4 v_id;
out float v_thickness;       // Edge body thickness (in consistent units)
out float v_t;
out float v_tStart;
out float v_tEnd;
out float v_side;
out float v_antialiasingWidth;  // Anti-aliasing width (normalized: u_correctionRatio / thickness)
out vec2 v_source;
out vec2 v_target;
out float v_edgeLength;
`).concat(v?`
out float v_sourceNodeSize;  // Source node size (mirrored in labels/generator.ts as plain float)
out float v_targetNodeSize;  // Target node size (mirrored in labels/generator.ts as plain float)`:"",`
`).concat(g?`
out vec4 v_sourceColor;
out vec4 v_targetColor;`:"",`
// Zone varyings
out float v_zone;            // 0=tail, 1=body, 2=head
out float v_zoneT;           // Position within zone [0,1]
out float v_headLengthRatio; // Head length as ratio of thickness
out float v_tailLengthRatio; // Tail length as ratio of thickness
out float v_headWidthRatio;  // Head width factor
out float v_tailWidthRatio;  // Tail width factor

// Multi-path/extremity varyings
flat out int v_pathId;
flat out int v_headId;
flat out int v_tailId;

// Path/layer attribute varyings (fetched from edge attribute texture)
`).concat(i.vertexVaryingDeclarations,`

const float bias = 255.0 / 254.0;

// Width factor array for extremities (shared pool for head/tail)
const float EXTREMITY_WIDTH_FACTORS[`).concat(n.length,"] = float[](").concat(c,`);

// All path functions
`).concat($a(r),`

// Path selector functions
`).concat(Va(r),`

// Node-data fetch helper (geometry texel of the two-texel node stride)
`).concat(At,`
`).concat(g?Kd:"",`
// Per-edge clamp from the frame-pass (tStart, tEnd, straightenFactor, pathLength)
`).concat(gn,`

void main() {
  // Fetch edge data from edge texture (2 texels per edge)
  // Texel 0: sourceNodeIndex, targetNodeIndex, thickness, reserved
  // Texel 1: headLengthRatio, tailLengthRatio, pathId, (headId << 4) | tailId
  int edgeIdx = int(a_edgeIndex);

  // Hidden edges are flagged with a negative row by EdgeProgram.process(). Push
  // the whole primitive outside the clip volume: every vertex lands at the same
  // out-of-range position, so it is fully clipped and rasterizes nothing —
  // neither to the frame buffer nor to the picking buffer.
  if (edgeIdx < 0) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    v_color = vec4(0.0);
    v_id = vec4(0.0);
    return;
  }

  int texel0Idx = edgeIdx * 2;
  int texel1Idx = edgeIdx * 2 + 1;
  ivec2 edgeTexCoord0 = ivec2(texel0Idx % u_edgeDataTextureWidth, texel0Idx / u_edgeDataTextureWidth);
  ivec2 edgeTexCoord1 = ivec2(texel1Idx % u_edgeDataTextureWidth, texel1Idx / u_edgeDataTextureWidth);
  vec4 edgeData0 = texelFetch(u_edgeDataTexture, edgeTexCoord0, 0);
  vec4 edgeData1 = texelFetch(u_edgeDataTexture, edgeTexCoord1, 0);

  // Unpack edge data
  int srcIdx = int(edgeData0.x);
  int tgtIdx = int(edgeData0.y);
  float a_thickness = edgeData0.z;
  // edgeData0.w is now reserved (curvature moved to path attribute texture)
  float a_headLengthRatio = edgeData1.x;
  float a_tailLengthRatio = edgeData1.y;
  int pathId = int(edgeData1.z);
  int extremityPacked = int(edgeData1.w);
  int headId = extremityPacked >> 4;
  int tailId = extremityPacked & 15;

  // Fetch path/layer attributes from edge attribute texture
`).concat(i.fetchCode,`

  // Assign path/layer attribute varyings
`).concat(i.varyingAssignments,`

  // Fetch source and target node geometry (texel 0 of the two-texel node stride)
  vec4 srcNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  vec4 tgtNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);

  vec2 a_source = srcNodeData.xy;
  vec2 a_target = tgtNodeData.xy;
`).concat(v?`
  // Assign node size varyings early (path functions like loops need them during clamping)
  v_sourceNodeSize = srcNodeData.z;
  v_targetNodeSize = tgtNodeData.z;`:"",`
`).concat(g?`
  v_sourceColor = readNodeColor(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  v_targetColor = readNodeColor(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);`:"",`

  // Convert thickness to WebGL units
  float minThickness = u_minEdgeThickness;
  float pixelsThickness = max(a_thickness, minThickness * u_sizeRatio);
  float webGLThickness = pixelsThickness * u_correctionRatio / u_sizeRatio;

  // Extremity parameters from ID lookups (shared pool)
  float headLengthRatio = a_headLengthRatio;
  float tailLengthRatio = a_tailLengthRatio;
  float headWidthFactor = EXTREMITY_WIDTH_FACTORS[headId];
  float tailWidthFactor = EXTREMITY_WIDTH_FACTORS[tailId];
  float minBodyLengthRatio = `).concat(Oe(h),`;

  // Per-edge values from the frame-pass texture (read by edge index).
  // tStart/tEnd are the ungated boundary clamps: re-apply the body's extremity
  // gating here (no extremity → body runs to the node center, 0/1).
  vec4 frameClamp = readFrameTexel(u_edgeFrameTexture, u_edgeFrameTextureWidth, edgeIdx);
  float tStart           = a_tailLengthRatio > 0.0 ? frameClamp.x : 0.0;
  float tEnd             = a_headLengthRatio > 0.0 ? frameClamp.y : 1.0;
  float straightenFactor = frameClamp.z;
  float pathLength       = frameClamp.w;

  // Anti-aliasing width (~1 pixel, normalized by thickness)
  float antialiasingWidth = u_correctionRatio / webGLThickness;

  float visibleLength = pathLength * (tEnd - tStart);

  // Compute extremity lengths in world units
  float headLength = headLengthRatio * webGLThickness;
  float tailLength = tailLengthRatio * webGLThickness;
  float minBodyLength = minBodyLengthRatio * webGLThickness;

  // Handle short edges: scale down extremities if needed
  float totalNeededLength = headLength + tailLength + minBodyLength;
  float extremityScale = 1.0;
  if (totalNeededLength > visibleLength && totalNeededLength > 0.0001) {
    extremityScale = visibleLength / totalNeededLength;
    headLength *= extremityScale;
    tailLength *= extremityScale;
  }

  // Convert lengths to t-values
  float headLengthT = pathLength > 0.0001 ? headLength / pathLength : 0.0;
  float tailLengthT = pathLength > 0.0001 ? tailLength / pathLength : 0.0;

  // Zone boundaries in t-space
  float tTailEnd = tStart + tailLengthT;
  float tHeadStart = tEnd - headLengthT;

  // Ensure body has non-negative length
  if (tTailEnd > tHeadStart) {
    float mid = (tStart + tEnd) * 0.5;
    tTailEnd = mid;
    tHeadStart = mid;
  }

  // Convert to webGL units for geometry expansion
  float aaWidthWebGL = antialiasingWidth * webGLThickness;

  // Extra geometry width for picking padding (0 in visual mode)
  #ifdef PICKING_MODE
    float pickingPaddingWebGL = u_pickingPadding * u_correctionRatio;
  #else
    float pickingPaddingWebGL = 0.0;
  #endif

  // Straight-line direction and normal (for blending when straightenFactor > 0)
  vec2 straightDir = length(a_target - a_source) > 0.0001
    ? normalize(a_target - a_source) : vec2(1.0, 0.0);
  vec2 straightNormal = vec2(-straightDir.y, straightDir.x);

  // Zone-based vertex processing using path selectors
  vec2 position;
  vec2 normal;
  float t;
  float zone = a_zone;
  float zoneT = a_zoneT;
  float side = a_side;

  // Scaled extremity width factors (geometry must be at least as wide as body)
  float scaledTailWidth = max(tailWidthFactor * extremityScale, 1.0);
  float scaledHeadWidth = max(headWidthFactor * extremityScale, 1.0);

  if (zone < 0.5) {
    // TAIL ZONE: rectangular quad with scaled width
    vec2 tang = queryPathTangent(pathId, tTailEnd, a_source, a_target);
    normal = vec2(-tang.y, tang.x);
    vec2 centerPos = mix(queryPathPosition(pathId, tStart, a_source, a_target),
                         queryPathPosition(pathId, tTailEnd, a_source, a_target), zoneT);
    float halfWidth = webGLThickness * scaledTailWidth * 0.5 + aaWidthWebGL + pickingPaddingWebGL;
    position = centerPos + normal * side * halfWidth;
    t = mix(tStart, tTailEnd, zoneT);

  } else if (zone < 1.5) {
    // BODY ZONE: follows path curvature with width = 1.0
    t = mix(tTailEnd, tHeadStart, zoneT);
    normal = queryPathNormal(pathId, t, a_source, a_target);
    float halfWidth = webGLThickness * 0.5 + aaWidthWebGL + pickingPaddingWebGL;
    position = queryPathPosition(pathId, t, a_source, a_target) + normal * side * halfWidth;

  } else {
    // HEAD ZONE: rectangular quad with scaled width
    vec2 tang = queryPathTangent(pathId, tHeadStart, a_source, a_target);
    normal = vec2(-tang.y, tang.x);
    vec2 centerPos = mix(queryPathPosition(pathId, tHeadStart, a_source, a_target),
                         queryPathPosition(pathId, tEnd, a_source, a_target), zoneT);
    float halfWidth = webGLThickness * scaledHeadWidth * 0.5 + aaWidthWebGL + pickingPaddingWebGL;
    position = centerPos + normal * side * halfWidth;
    t = mix(tHeadStart, tEnd, zoneT);
  }

  // Blend toward straight line based on path twist in extremity zones
  if (straightenFactor > 0.001) {
    float zoneWidth = zone < 0.5 ? webGLThickness * scaledTailWidth * 0.5 + aaWidthWebGL + pickingPaddingWebGL :
                      zone < 1.5 ? webGLThickness * 0.5 + aaWidthWebGL + pickingPaddingWebGL :
                      webGLThickness * scaledHeadWidth * 0.5 + aaWidthWebGL + pickingPaddingWebGL;
    vec2 straightPos = mix(a_source, a_target, t) + straightNormal * side * zoneWidth;
    position = mix(position, straightPos, straightenFactor);
  }

  gl_Position = vec4((u_matrix * vec3(position, 1.0)).xy, 0.0, 1.0);

  // Pass varyings to fragment shader
  v_color = a_color;
  v_color.a *= bias;
  v_opacity = a_opacity;
  v_id = a_id;
  v_thickness = webGLThickness;
  v_t = t;
  v_tStart = tStart;
  v_tEnd = tEnd;
  v_side = side;
  v_antialiasingWidth = antialiasingWidth;
  v_source = a_source;
  v_target = a_target;
  v_edgeLength = pathLength;

  // Zone varyings
  v_zone = zone;
  v_zoneT = zoneT;
  v_headLengthRatio = headLengthRatio * extremityScale;
  v_tailLengthRatio = tailLengthRatio * extremityScale;
  // Scale extremity width proportionally with length when crushed
  v_headWidthRatio = headWidthFactor * extremityScale;
  v_tailWidthRatio = tailWidthFactor * extremityScale;

  // Multi-path varyings
  v_pathId = pathId;
  v_headId = headId;
  v_tailId = tailId;
}
`);return _}function Hc(r,n,t,e){var a=ct([].concat(oe(r),oe(t))),i=Gn(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding"]),o=new Set,l=[],u=function(y){!s.has(y.name)&&!o.has(y.name)&&(o.add(y.name),l.push("uniform ".concat(y.type," ").concat(y.name,";")))};r.forEach(function(f){return f.uniforms.forEach(u)}),n.forEach(function(f){return f.uniforms.forEach(u)}),t.forEach(function(f){return f.uniforms.forEach(u)});var d=n.map(function(f){var y;return Oe((y=f.baseRatio)!==null&&y!==void 0?y:.5)}).join(", "),c=function(y){var m,p;return n.length>1?"EXTREMITY_BASE_RATIOS[".concat(y,"]"):Oe((m=(p=n[0])===null||p===void 0?void 0:p.baseRatio)!==null&&m!==void 0?m:.5)},h=n.some(function(f){return Lt(f.length)?!0:f.length>0}),g=t.some(function(f){return f.needsNodeColors}),v=r.some(function(f){return f.needsNodeSize}),_=t.map(function(f,y){return"  // Layer ".concat(y+1,": ").concat(f.name,`
  color = blendOver(color, layer_`).concat(f.name,"(context));")}).join(`

`),b=`#version 300 es
precision highp float;

// Standard varyings
in vec4 v_color;
in float v_opacity;
in vec4 v_id;
in float v_thickness;       // Edge body thickness
in float v_t;
in float v_tStart;
in float v_tEnd;
in float v_side;
in float v_antialiasingWidth;  // Anti-aliasing width (normalized: u_correctionRatio / thickness)
in vec2 v_source;
in vec2 v_target;
in float v_edgeLength;
`.concat(v?`
in float v_sourceNodeSize;   // Source node size (mirrored in labels/generator.ts as plain float)
in float v_targetNodeSize;   // Target node size (mirrored in labels/generator.ts as plain float)`:"",`
`).concat(g?`
in vec4 v_sourceColor;
in vec4 v_targetColor;`:"",`
// Zone varyings
in float v_zone;            // 0=tail, 1=body, 2=head
in float v_zoneT;           // Position within zone [0,1]
in float v_headLengthRatio; // Head length as ratio of thickness (scaled for short edges)
in float v_tailLengthRatio; // Tail length as ratio of thickness (scaled for short edges)
in float v_headWidthRatio;  // Head width factor
in float v_tailWidthRatio;  // Tail width factor

// Multi-path/extremity varyings
flat in int v_pathId;
flat in int v_headId;
flat in int v_tailId;

// Path/layer attribute varyings (from vertex shader texture fetch)
`).concat(i.fragmentVaryingDeclarations,`

// Standard uniforms (needed by some path types)
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_cameraAngle;
#ifdef PICKING_MODE
uniform float u_pickingPadding;
#endif

// Custom uniforms
`).concat(l.join(`
`),`

// Fragment output (single target - picking handled via separate pass)
out vec4 fragColor;

`).concat(n.length>1?`// Base ratio array for extremities (shared pool for head/tail)
const float EXTREMITY_BASE_RATIOS[`.concat(n.length,"] = float[](").concat(d,");"):"",`

// EdgeContext struct
struct EdgeContext {
  float t;                   // Position along path [0, 1]
  float sdf;                 // Signed distance from centerline
  vec2 position;             // World position
  vec2 tangent;              // Path tangent
  vec2 normal;               // Path normal
  float thickness;           // Edge thickness
  float aaWidth;             // Anti-aliasing width
  float edgeLength;          // Total path length
  float tStart;              // Clamped start t
  float tEnd;                // Clamped end t
  float distanceFromSource;  // Arc distance from source
  float distanceToTarget;    // Arc distance to target
};

EdgeContext context;

// Alpha "over" compositing for layer blending
vec4 blendOver(vec4 bg, vec4 fg) {
  float a = fg.a;
  return vec4(mix(bg.rgb, fg.rgb, a), bg.a + a * (1.0 - bg.a));
}

// All path functions
`).concat($a(r),`

// Path selector functions
`).concat(Va(r),`

// All extremity functions
`).concat(Gc(n),`

// Extremity SDF selector (shared pool for head/tail)
`).concat(Wc(n),`

// Layer functions
`).concat(t.map(function(f){return f.glsl}).join(`

`),`

// Helper: Compute arc length using path selector
float computeArcLengthMulti(int pathId, float t0, float t1, vec2 source, vec2 target, int samples) {
  float arcLen = 0.0;
  vec2 prev = queryPathPosition(pathId, t0, source, target);
  for (int i = 1; i <= samples; i++) {
    float t = t0 + (t1 - t0) * float(i) / float(samples);
    vec2 curr = queryPathPosition(pathId, t, source, target);
    arcLen += length(curr - prev);
    prev = curr;
  }
  return arcLen;
}

void main() {
  // Compute normalized t within visible edge (0 = start, 1 = end)
  float tNorm = (v_t - v_tStart) / max(v_tEnd - v_tStart, 0.0001);

  // Edge body half-thickness
  float halfThickness = v_thickness * 0.5;

  // Convert normalized AA width to webGL units (~1 pixel)
  float aaWidthWebGL = v_antialiasingWidth * v_thickness;

  // Distance from centerline based on v_side interpolation
  float zoneWidthFactor = v_zone < 0.5 ? v_tailWidthRatio :
                          v_zone < 1.5 ? 1.0 :
                          v_headWidthRatio;
  // In PICKING_MODE, inflate halfGeometryWidth to match the inflated vertex geometry
  #ifdef PICKING_MODE
    float halfGeometryWidth = halfThickness * zoneWidthFactor + aaWidthWebGL + u_pickingPadding * aaWidthWebGL;
  #else
    float halfGeometryWidth = halfThickness * zoneWidthFactor + aaWidthWebGL;
  #endif
  float distFromCenter = abs(v_side) * halfGeometryWidth;

  // Populate EdgeContext (for layer functions)
  context.t = tNorm;
  context.sdf = distFromCenter - halfThickness;
  context.position = queryPathPosition(v_pathId, v_t, v_source, v_target);
  context.tangent = queryPathTangent(v_pathId, v_t, v_source, v_target);
  context.normal = vec2(-context.tangent.y, context.tangent.x);
  context.thickness = v_thickness;
  context.aaWidth = aaWidthWebGL;
  context.edgeLength = v_edgeLength;
  context.tStart = v_tStart;
  context.tEnd = v_tEnd;

  // Compute arc distances
  float visibleLength = v_edgeLength * (v_tEnd - v_tStart);
  float pathT = v_t;
  float pathTNorm = tNorm;
`).concat(r.every(function(f){return f.linearParameterization})?`  // All paths have linear parameterization: t maps directly to arc distance
  context.distanceFromSource = pathTNorm * visibleLength;
  context.distanceToTarget = (1.0 - pathTNorm) * visibleLength;`:r.every(function(f){return!f.linearParameterization})?`  // No paths have linear parameterization: use numerical integration
  context.distanceFromSource = computeArcLengthMulti(v_pathId, v_tStart, pathT, v_source, v_target, 16);
  context.distanceToTarget = computeArcLengthMulti(v_pathId, pathT, v_tEnd, v_source, v_target, 16);`:`  // Mixed parameterization: use analytical for linear paths, numerical for others
  if (`.concat(r.filter(function(f){return f.linearParameterization}).map(function(f){return"v_pathId == ".concat(r.indexOf(f))}).join(" || "),`) {
    context.distanceFromSource = pathTNorm * visibleLength;
    context.distanceToTarget = (1.0 - pathTNorm) * visibleLength;
  } else {
    context.distanceFromSource = computeArcLengthMulti(v_pathId, v_tStart, pathT, v_source, v_target, 16);
    context.distanceToTarget = computeArcLengthMulti(v_pathId, pathT, v_tEnd, v_source, v_target, 16);
  }`),`

  // Compute SDF based on zone using extremity selector (shared pool)
  float bodySDF = distFromCenter - halfThickness;
  float finalSDF;

`).concat(h?`  // Base ratios, from baseRatioLookup
  float headBaseRatio = `.concat(c("v_headId"),`;
  float tailBaseRatio = `).concat(c("v_tailId"),`;

  if (v_zone < 0.5) {
    // TAIL ZONE: v_zoneT goes 0 (tip) to 1 (base)
    vec2 uv = vec2((1.0 - v_zoneT) * v_tailLengthRatio, v_side * v_tailWidthRatio * 0.5);
    float tailSDF = queryExtremitySDF(v_tailId, uv, v_tailLengthRatio, v_tailWidthRatio) * v_thickness;

    // Apply union only near base (v_zoneT > 1 - baseRatio)
    if (v_zoneT > 1.0 - tailBaseRatio) {
      finalSDF = min(tailSDF, bodySDF);
    } else {
      finalSDF = tailSDF;
    }
  } else if (v_zone < 1.5) {
    // BODY ZONE: distance from centerline
    finalSDF = bodySDF;
  } else {
    // HEAD ZONE: v_zoneT goes 0 (base) to 1 (tip)
    vec2 uv = vec2(v_zoneT * v_headLengthRatio, v_side * v_headWidthRatio * 0.5);
    float headSDF = queryExtremitySDF(v_headId, uv, v_headLengthRatio, v_headWidthRatio) * v_thickness;

    // Apply union only near base (v_zoneT < baseRatio)
    if (v_zoneT < headBaseRatio) {
      finalSDF = min(headSDF, bodySDF);
    } else {
      finalSDF = headSDF;
    }
  }`):`  // No extremity draws tail/head geometry, so every vertex is body zone.
  finalSDF = bodySDF;`,`

  #ifdef PICKING_MODE
    // Picking pass: output edge ID for pixels within the picking area
    if (finalSDF > u_pickingPadding * aaWidthWebGL) discard;
    fragColor = v_id;
  #else
`).concat(e?`    // Visual pass: anti-aliased edge with layers, edge opacity applied once
    float alpha = smoothstep(aaWidthWebGL, -aaWidthWebGL, finalSDF) * v_opacity;`:`    // Visual pass: hard-edged (no anti-aliasing gradient) edge with layers, edge opacity applied once
    float alpha = (finalSDF < 0.0 ? 1.0 : 0.0) * v_opacity;`,`
    if (alpha < 0.01) discard;

    // Apply layers sequentially with "over" compositing
    vec4 color = vec4(0.0);

`).concat(_,`

    // Mix with transparent to fade both color AND alpha (pre-multiplied alpha for correct blending)
    fragColor = mix(vec4(0.0), color, alpha);
  #endif
}
`);return b}function $c(r,n,t){var e=Lt(n.length)?!0:n.length>0,a=Lt(t.length)?!0:t.length>0;if(r.generateConstantData){var i=r.generateConstantData();return{data:i.data,attributes:i.attributes,verticesPerEdge:i.verticesPerEdge}}return Uc(r.segments,e,a)}function Mi(r){var n,t=ks(r),e=t.paths,a=t.extremities,i=t.layers,s=(n=r.antialias)!==null&&n!==void 0?n:!0,o=new Map,l=new Map,u=new Map,d=$(e),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,g=$(a),v;try{for(g.s();!(v=g.n()).done;){var _=v.value,b=$(a),f;try{for(b.s();!(f=b.n()).done;){var y=f.value,m="".concat(h.name,":").concat(_.name,":").concat(y.name),p=$c(h,_,y);o.set(m,p.verticesPerEdge),l.set(m,p.data);var x=$(p.attributes),T;try{for(x.s();!(T=x.n()).done;){var E=T.value;u.has(E.name)||u.set(E.name,E)}}catch(q){x.e(q)}finally{x.f()}}}catch(q){b.e(q)}finally{b.f()}}}catch(q){g.e(q)}finally{g.f()}}}catch(q){d.e(q)}finally{d.f()}var A=Array.from(u.values()),C={};A.forEach(function(q,Z){C[q.name]=Z});var R=0,z="",k=$(o),S;try{for(k.s();!(S=k.n()).done;){var N=ze(S.value,2),M=N[0],I=N[1];I>R&&(R=I,z=M)}}catch(q){k.e(q)}finally{k.f()}var w=l.get(z)||[],P=z.split(":"),L=ze(P,1),W=L[0],H=e.find(function(q){return q.name===W}),j=[];H!=null&&H.generateConstantData?j=H.generateConstantData().attributes:j=[{name:"a_zone"},{name:"a_zoneT"},{name:"a_side"}];var U=w.map(function(q){var Z=new Array(A.length).fill(0);return j.forEach(function(ce,pe){var Ee=C[ce.name];Ee!==void 0&&pe<q.length&&(Z[Ee]=q[pe])}),Z});return{vertexShader:jc(e,a,i,A),fragmentShader:Hc(e,a,i,s),uniforms:Nc(e,a,i),attributes:Vc(),verticesPerEdge:R,constantData:U,constantAttributes:A,vertexCountsPerCombination:o,constantDataPerCombination:l}}function Vc(r,n,t){return[{name:"a_edgeIndex",size:1,type:Cn},{name:"a_color",size:4,type:Gi,normalized:!0},{name:"a_id",size:4,type:Gi,normalized:!0},{name:"a_opacity",size:1,type:Cn}]}var qc=`#version 300 es
precision highp float;

in vec4 v_clamp;

// RGBA32F target: stores (tStart, tEnd, straightenFactor, pathLength).
out vec4 fragColor;

void main() {
  fragColor = v_clamp;
}
`,Xc=(function(){function r(n,t){Te(this,r),F(this,"uniformLocations",{});var e=t.paths,a=t.extremities,i=t.layers,s=t.nodeShapes,o=t.nodeLayers;this.gl=n,this.hasAttributeData=ct([].concat(oe(e),oe(i))).floatsPerItem>0,this.hasNodeAttributeData=Object.keys(pn(s,o).offsets).length>0,this.vertexShader=za(n,Oc(e,a,i,s,o)),this.fragmentShader=Ma(n,qc),this.program=Wa(n,[this.vertexShader,this.fragmentShader]);var l=new Set;this.customUniforms=[];for(var u=0,d=[].concat(oe(e),oe(a));u<d.length;u++){var c=d[u],h=$(c.uniforms),g;try{for(h.s();!(g=h.n()).done;){var v=g.value;l.has(v.name)||(l.add(v.name),this.customUniforms.push(v))}}catch(m){h.e(m)}finally{h.f()}}var _=["u_sizeRatio","u_correctionRatio","u_cameraAngle","u_minEdgeThickness","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode","u_frameTextureWidth","u_frameTextureHeight"].concat(oe(this.customUniforms.map(function(m){return m.name}))),b=$(_),f;try{for(b.s();!(f=b.n()).done;){var y=f.value;this.uniformLocations[y]=n.getUniformLocation(this.program,y)}}catch(m){b.e(m)}finally{b.f()}this.vao=n.createVertexArray()}return Se(r,[{key:"run",value:function(t,e,a,i,s){if(a!==0){var o=this.gl,l=this.uniformLocations;o.useProgram(this.program),o.bindVertexArray(this.vao),l.u_sizeRatio&&o.uniform1f(l.u_sizeRatio,t.sizeRatio),l.u_correctionRatio&&o.uniform1f(l.u_correctionRatio,t.correctionRatio),l.u_cameraAngle&&o.uniform1f(l.u_cameraAngle,t.cameraAngle),l.u_minEdgeThickness&&o.uniform1f(l.u_minEdgeThickness,t.minEdgeThickness),l.u_nodeDataTexture&&o.uniform1i(l.u_nodeDataTexture,t.nodeDataTextureUnit),l.u_nodeDataTextureWidth&&o.uniform1i(l.u_nodeDataTextureWidth,t.nodeDataTextureWidth),l.u_edgeDataTexture&&o.uniform1i(l.u_edgeDataTexture,t.edgeDataTextureUnit),l.u_edgeDataTextureWidth&&o.uniform1i(l.u_edgeDataTextureWidth,t.edgeDataTextureWidth),l.u_frameTextureWidth&&o.uniform1f(l.u_frameTextureWidth,e.getTextureWidth()),l.u_frameTextureHeight&&o.uniform1f(l.u_frameTextureHeight,e.getTextureHeight()),this.hasAttributeData&&i&&(i.bind(It),l.u_edgeAttributeTexture&&o.uniform1i(l.u_edgeAttributeTexture,It),l.u_edgeAttributeTextureWidth&&o.uniform1i(l.u_edgeAttributeTextureWidth,i.getTextureWidth()),l.u_edgeAttributeTexelsPerEdge&&o.uniform1i(l.u_edgeAttributeTexelsPerEdge,i.getTexelsPerItem())),this.hasNodeAttributeData&&s&&(s.bind(Pt),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,Pt),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.customUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;ja(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}e.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,a),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteVertexArray(this.vao)}}])})();function Tn(r,n,t,e,a,i){if(r.length===1)return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
}`);var s=r.map(function(o,l){return"    case ".concat(l,": return path_").concat(o.name,"_").concat(t,"(").concat(i,");")}).join(`
`);return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  switch (pathId) {
`).concat(s,`
    default: return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
  }
}`)}var Yc=`
vec3 computeEdgeLabelBodyBounds(
  float tStart, float tEnd, float pathLength,
  float webGLThickness, float headLengthRatio, float tailLengthRatio
) {
  float visibleLength = pathLength * (tEnd - tStart);

  float headLength = headLengthRatio * webGLThickness;
  float tailLength = tailLengthRatio * webGLThickness;
  float totalNeededLength = headLength + tailLength;
  if (totalNeededLength > visibleLength && totalNeededLength > 0.0001) {
    float extremityScale = visibleLength / totalNeededLength;
    headLength *= extremityScale;
    tailLength *= extremityScale;
  }

  float bodyStartDist = tStart * pathLength + tailLength;
  float bodyEndDist = tEnd * pathLength - headLength;
  return vec3(bodyStartDist, bodyEndDist, max(bodyEndDist - bodyStartDist, 0.0));
}
`;function Kc(r,n){var t=Oe(r),e=Oe(n);return`
float computeEdgeLabelAlpha(float bodyLength, float textWidthWebGL) {
  float ratio = textWidthWebGL > 0.0001 ? min(bodyLength / textWidthWebGL, 1.0) : 1.0;
  if (ratio < `.concat(t,`) return 0.0;
  if (ratio < `).concat(e,") return (ratio - ").concat(t,") / (").concat(e," - ").concat(t,`);
  return 1.0;
}
`)}var Zc=`
float computeEdgeLabelScreenDir(int pathId, float t, vec2 source, vec2 target, mat3 matrix) {
  vec2 tangent = queryPathTangent(pathId, t, source, target);
  return (matrix * vec3(tangent, 0.0)).x < 0.0 ? -1.0 : 1.0;
}
`,Qc=`
float computeEdgeLabelPerpOffset(
  float positionMode,
  float halfThickness, float marginWebGL, float halfTextHeight,
  float readingSign, float screenDir
) {
  float magnitude = halfThickness + marginWebGL + halfTextHeight;
  if (positionMode == 1.0) return magnitude * readingSign;
  if (positionMode == 2.0) return -magnitude * readingSign;
  if (positionMode == 3.0) return magnitude * screenDir;
  return 0.0;
}
`;function Ps(r){var n=r.paths,t=r.minVisibilityThreshold,e=r.fullVisibilityThreshold,a=n.some(function(o){return o.hasSharpCorners}),i=n.map(function(o){return"// --- Path: ".concat(o.name,` ---
`).concat(o.glsl,`

// Tangent/normal functions: analytical if provided, otherwise numerical
`).concat(o.analyticalTangentGlsl||Ds(o.name),`

// Auto-generated fallbacks for any missing path functions
`).concat(Cs(o.name,o.glsl),`

// Corner skip helpers (for paths with sharp corners like step/taxi)
`).concat(o.cornerSkipGlsl||"",`
`)}).join(`
`),s=a?`// Corner function selectors (only some paths have sharp corners)
vec2 queryGetCornerTs(int pathId, vec2 source, vec2 target) {
  switch (pathId) {
`.concat(n.map(function(o,l){return o.hasSharpCorners?"    case ".concat(l,": return path_").concat(o.name,"_getCornerTs(source, target);"):"    case ".concat(l,": return vec2(-1.0, -1.0); // No corners for ").concat(o.name)}).join(`
`),`
    default: return vec2(-1.0, -1.0);
  }
}

vec2 queryGetCornerConcavity(int pathId, vec2 source, vec2 target, float perpOffset) {
  switch (pathId) {
`).concat(n.map(function(o,l){return o.hasSharpCorners?"    case ".concat(l,": return path_").concat(o.name,"_getCornerConcavity(source, target, perpOffset);"):"    case ".concat(l,": return vec2(0.0, 0.0); // No corners for ").concat(o.name)}).join(`
`),`
    default: return vec2(0.0, 0.0);
  }
}`):"";return`
// ============================================================================
// Node data fetch (geometry texel) and per-edge clamp fetch (edge-frame texture)
// ============================================================================

`.concat(At,`
`).concat(gn,`

// ============================================================================
// Path Functions (one block per path)
// ============================================================================

`).concat(i,`

// ============================================================================
// Path Query Selectors (dispatch by pathId)
// ============================================================================

`).concat(Tn(n,"queryPathPosition","position","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(Tn(n,"queryPathTangent","tangent","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(Tn(n,"queryPathNormal","normal","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(Tn(n,"queryPathLength","length","float","vec2 source, vec2 target","source, target"),`

`).concat(Tn(n,"queryPathTAtDistance","t_at_distance","float","float dist, vec2 source, vec2 target","dist, source, target"),`

`).concat(s,`

// ============================================================================
// Shared helpers (body bounds, alpha ramp, screen direction, perpendicular offset)
// ============================================================================

`).concat(Yc,`
`).concat(Kc(t,e),`
`).concat(Zc,`
`).concat(Qc,`
`)}var Jc=xt.fontSize,eh=new Map,Is=24,Wi=(Is+1)*2;function th(r){var n=r.paths,t=r.fontSizeMode,e=r.headLengthRatio,a=r.tailLengthRatio,i=r.minVisibilityThreshold,s=r.fullVisibilityThreshold,o=r.keepUpright,l=t==="scaled",u=fn(),d=ct([].concat(oe(n),[u])),c=Gn(d),h=`#version 300 es

// Per-instance attributes
in float a_edgeIndex;
in float a_edgeAttrIndex;
in float a_baseFontSize;
in float a_totalTextWidth;
in float a_positionMode;
in float a_margin;
in float a_padding;
in vec4 a_color;
in vec4 a_id;

// Per-vertex (constant) attribute: strip vertex index
in float a_vertexIndex;

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_pixelRatio;
uniform float u_cameraAngle;
uniform vec2 u_resolution;
uniform sampler2D u_nodeDataTexture;
uniform int u_nodeDataTextureWidth;
uniform sampler2D u_edgeDataTexture;
uniform int u_edgeDataTextureWidth;
uniform sampler2D u_edgeFrameTexture; // Per-edge clamp (tStart, tEnd, straightenFactor, pathLength)
uniform int u_edgeFrameTextureWidth;
`.concat(l?"uniform float u_zoomSizeRatio;":"",`

`).concat(c.uniformDeclarations,`

out vec4 v_color;
out vec4 v_id;
out float v_alphaModifier;

const float ATLAS_FONT_SIZE = `).concat(Oe(Jc),`;
const float HEAD_RATIO = `).concat(Oe(e),`;
const float TAIL_RATIO = `).concat(Oe(a),`;
const int RIBBON_SEGMENTS = `).concat(Is,`;

// Path attribute varyings (declared as plain locals since this shader has no FS inputs for them)
`).concat(c.vertexVaryingDeclarations.replace(/out /g,""),`

// Node size variables used by some path functions (self-loops, etc.)
float v_sourceNodeSize;
float v_targetNodeSize;

// Shared preamble: shape SDFs, path functions + selectors, clamp, helpers.
`).concat(Ps({paths:n,minVisibilityThreshold:i,fullVisibilityThreshold:s}),`

void main() {
  int vIdx = int(a_vertexIndex);
  int pairIdx = vIdx / 2;
  int side = vIdx - pairIdx * 2; // 0 = left/bottom, 1 = right/top

  // --- Fetch edge data (2 texels per edge) ---
  int edgeIdx = int(a_edgeIndex);
  int texel0Idx = edgeIdx * 2;
  int texel1Idx = edgeIdx * 2 + 1;
  ivec2 e0 = ivec2(texel0Idx % u_edgeDataTextureWidth, texel0Idx / u_edgeDataTextureWidth);
  ivec2 e1 = ivec2(texel1Idx % u_edgeDataTextureWidth, texel1Idx / u_edgeDataTextureWidth);
  vec4 edgeData0 = texelFetch(u_edgeDataTexture, e0, 0);
  vec4 edgeData1 = texelFetch(u_edgeDataTexture, e1, 0);

  int srcIdx = int(edgeData0.x);
  int tgtIdx = int(edgeData0.y);
  float thickness = edgeData0.z;
  int pathId = int(edgeData1.z);

  // --- Fetch path attributes (curvature, etc.) ---
  {
    int edgeIdx = int(a_edgeAttrIndex);
`).concat(c.fetchCode,`
`).concat(c.varyingAssignments,`
  }

  // --- Fetch node data: geometry (texel 0) + rotation flags (texel 1) ---
  vec4 srcN = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  vec4 tgtN = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);

  vec2 source = srcN.xy;
  vec2 target = tgtN.xy;
  float sourceSize = srcN.z;
  float targetSize = tgtN.z;
  v_sourceNodeSize = sourceSize;
  v_targetNodeSize = targetSize;

  // --- Pixel-to-graph conversion (fixed font mode) ---
  float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
  float pixelToGraph = 2.0 / (matrixScaleX * u_resolution.x);

  float webGLThickness = thickness * u_correctionRatio / u_sizeRatio;

  // --- Body bounds (shared with edge label shader) ---
  vec4 edgeClamp = readFrameTexel(u_edgeFrameTexture, u_edgeFrameTextureWidth, edgeIdx);
  vec3 bodyBounds = computeEdgeLabelBodyBounds(
    edgeClamp.x, edgeClamp.y, edgeClamp.w,
    webGLThickness, HEAD_RATIO, TAIL_RATIO
  );
  float bodyStartDist = bodyBounds.x;
  float bodyEndDist = bodyBounds.y;
  float bodyLength = bodyBounds.z;

  // --- Text dimensions ---
  float baseFontSize = a_baseFontSize;
  `).concat(l?`float fontScale = baseFontSize / ATLAS_FONT_SIZE * u_zoomSizeRatio;
  float textWidthWebGL = a_totalTextWidth * fontScale * u_correctionRatio / u_sizeRatio;
  float halfTextHeight = baseFontSize * 0.35 * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;
  float marginWebGL = a_margin * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;`:`float fontScale = baseFontSize / ATLAS_FONT_SIZE;
  float textWidthWebGL = a_totalTextWidth * fontScale * pixelToGraph;
  float halfTextHeight = baseFontSize * 0.35 * pixelToGraph;
  float marginWebGL = a_margin * pixelToGraph;`,`
  float paddingWebGL = a_padding * pixelToGraph;

  // --- Alpha modifier (shared with edge label shader) ---
  float alphaModifier = computeEdgeLabelAlpha(bodyLength, textWidthWebGL);
  if (alphaModifier <= 0.0 || textWidthWebGL <= 0.0) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    v_color = vec4(0.0);
    v_id = vec4(0.0);
    v_alphaModifier = 0.0;
    return;
  }

  // --- Perpendicular offset (shared with edge label shader) ---
  float bodyCenterDist = (bodyStartDist + bodyEndDist) * 0.5;
  float centerT = queryPathTAtDistance(pathId, bodyCenterDist, source, target);
  float screenDir = computeEdgeLabelScreenDir(pathId, centerT, source, target, u_matrix);
  float readingSign = `).concat(o?"screenDir":"1.0",`;
  float halfThickness = webGLThickness * 0.5;
  float perpOffset = computeEdgeLabelPerpOffset(
    a_positionMode, halfThickness, marginWebGL, halfTextHeight, readingSign, screenDir
  );

  // --- Ribbon span (clipped to body) ---
  float halfTextWebGL = textWidthWebGL * 0.5;
  float labelStartDist = max(bodyCenterDist - halfTextWebGL, bodyStartDist);
  float labelEndDist = min(bodyCenterDist + halfTextWebGL, bodyEndDist);

  // Sample centerline at this pair, then apply perpendicular offset.
  // The ribbon follows the centerline path (simple & robust); for curved edges
  // this closely matches the offset path the characters sit on.
  float u = float(pairIdx) / float(RIBBON_SEGMENTS);
  float arcDist = mix(labelStartDist, labelEndDist, u);
  float t = queryPathTAtDistance(pathId, arcDist, source, target);
  vec2 pos = queryPathPosition(pathId, t, source, target);
  vec2 tan = queryPathTangent(pathId, t, source, target);
  vec2 perp = vec2(-tan.y, tan.x);

  vec2 centerPos = pos + perp * perpOffset;

  float halfRibbon = halfTextHeight + paddingWebGL;
  float sideSign = side == 0 ? -1.0 : 1.0;
  vec2 ribbonPos = centerPos + perp * (sideSign * halfRibbon);

  vec3 clipPos = u_matrix * vec3(ribbonPos, 1.0);
  gl_Position = vec4(clipPos.xy, 0.0, 1.0);

  v_color = a_color;
  v_id = a_id;
  v_alphaModifier = alphaModifier;
}
`);return h}var nh=`#version 300 es
precision highp float;

in vec4 v_color;
in vec4 v_id;
in float v_alphaModifier;

out vec4 fragColor;

void main() {
#ifdef PICKING_MODE
  if (v_alphaModifier <= 0.0) discard;
  fragColor = v_id;
#else
  float alpha = v_color.a * v_alphaModifier;
  if (alpha <= 0.0) discard;
  fragColor = vec4(v_color.rgb * alpha, alpha);
#endif
}
`;function rh(r,n,t,e){var a=e.shaderConfig,i=a.paths,s=a.fontSizeMode;if(i.length===0)throw new Error("createEdgeLabelBackgroundProgram: shaderConfig must declare at least one path");var o=fn(),l=ct([].concat(oe(i),[o])),u=xr([].concat(oe(i),[o]),l),d=th(a),c=(function(h){function g(v,_,b){var f;return Te(this,g),f=Xe(this,g,[v,_,b]),F(f,"totalCount",0),F(f,"bufferCapacity",0),F(f,"edgeAttributeTexture",null),f.edgeAttributeTexture=new yr(v,l),f.packedAttributeData=new Float32Array(l.floatsPerItem),f}return Ye(g,h),Se(g,[{key:"getDefinition",value:function(){for(var _=WebGL2RenderingContext,b=_.FLOAT,f=_.UNSIGNED_BYTE,y=_.TRIANGLE_STRIP,m=[],p=0;p<Wi;p++)m.push([p]);var x=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_resolution","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth"];return s==="scaled"&&x.push("u_zoomSizeRatio"),l.floatsPerItem>0&&x.push("u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"),{VERTICES:Wi,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:nh,METHOD:y,UNIFORMS:x,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:b},{name:"a_edgeAttrIndex",size:1,type:b},{name:"a_baseFontSize",size:1,type:b},{name:"a_totalTextWidth",size:1,type:b},{name:"a_positionMode",size:1,type:b},{name:"a_margin",size:1,type:b},{name:"a_padding",size:1,type:b},{name:"a_color",size:4,type:f,normalized:!0},{name:"a_id",size:4,type:f,normalized:!0}],CONSTANT_ATTRIBUTES:[{name:"a_vertexIndex",size:1,type:b}],CONSTANT_DATA:m}}},{key:"processEdgeLabelBackground",value:function(_,b,f){var y=0;if(this.edgeAttributeTexture&&l.floatsPerItem>0){y=this.edgeAttributeTexture.allocate(b);var m=this.packedAttributeData;_r(u,f.edgeAttributes,m,"",eh,0),this.edgeAttributeTexture.updateAllAttributes(b,m)}var p=this.floats,x=this.ints,T=_*this.STRIDE;p[T++]=f.edgeIndex,p[T++]=y,p[T++]=f.baseFontSize,p[T++]=f.totalTextWidth,p[T++]=f.positionMode,p[T++]=f.margin,p[T++]=f.padding,p[T++]=f.color,x[T++]=f.id}},{key:"setUniforms",value:function(_,b){var f=b.gl,y=b.uniformLocations;if(f.uniformMatrix3fv(y.u_matrix,!1,_.matrix),f.uniform1f(y.u_sizeRatio,_.sizeRatio),f.uniform1f(y.u_correctionRatio,_.correctionRatio),f.uniform1f(y.u_pixelRatio,_.pixelRatio),f.uniform1f(y.u_cameraAngle,_.cameraAngle),f.uniform2f(y.u_resolution,_.width,_.height),y.u_nodeDataTexture!==void 0&&f.uniform1i(y.u_nodeDataTexture,_.nodeDataTextureUnit),y.u_nodeDataTextureWidth!==void 0&&f.uniform1i(y.u_nodeDataTextureWidth,_.nodeDataTextureWidth),y.u_edgeDataTexture!==void 0&&f.uniform1i(y.u_edgeDataTexture,_.edgeDataTextureUnit),y.u_edgeDataTextureWidth!==void 0&&f.uniform1i(y.u_edgeDataTextureWidth,_.edgeDataTextureWidth),y.u_edgeFrameTexture!==void 0&&f.uniform1i(y.u_edgeFrameTexture,_.edgeFrameTextureUnit),y.u_edgeFrameTextureWidth!==void 0&&f.uniform1i(y.u_edgeFrameTextureWidth,_.edgeFrameTextureWidth),s==="scaled"&&y.u_zoomSizeRatio!==void 0){var m=this.renderer.getSetting("zoomToSizeRatioFunction");f.uniform1f(y.u_zoomSizeRatio,1/m(_.zoomRatio))}this.edgeAttributeTexture&&l.floatsPerItem>0&&y.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(It),f.uniform1i(y.u_edgeAttributeTexture,It),f.uniform1i(y.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),f.uniform1i(y.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()))}},{key:"renderProgram",value:function(_,b){this.edgeAttributeTexture&&l.floatsPerItem>0&&this.edgeAttributeTexture.upload(),qe(g,"renderProgram",this)([_,b])}},{key:"kill",value:function(){this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),qe(g,"kill",this)([])}},{key:"drawWebGL",value:function(_,b){var f=b.gl;this.totalCount!==0&&f.drawArraysInstanced(f.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(_){this.totalCount=_,_>this.bufferCapacity&&(this.bufferCapacity=Math.max(_,Math.ceil(this.bufferCapacity*1.5)||10),qe(g,"reallocate",this)([this.bufferCapacity]))}}])})(Ft);return new c(r,n,t)}function Fs(r){var n,t,e,a,i,s;return{paths:r.paths,headLengthRatio:(n=r.headLengthRatio)!==null&&n!==void 0?n:0,tailLengthRatio:(t=r.tailLengthRatio)!==null&&t!==void 0?t:0,fontSizeMode:(e=r.fontSizeMode)!==null&&e!==void 0?e:"fixed",minVisibilityThreshold:(a=r.minVisibilityThreshold)!==null&&a!==void 0?a:.7,fullVisibilityThreshold:(i=r.fullVisibilityThreshold)!==null&&i!==void 0?i:.8,keepUpright:(s=r.keepUpright)!==null&&s!==void 0?s:!0}}var ah=xt.fontSize,ih=17/64;function oh(r){var n=r.paths,t=r.hasBorder,e=t===void 0?!1:t,a=r.fontSizeMode,i=a===void 0?"fixed":a,s=r.minVisibilityThreshold,o=s===void 0?.5:s,l=r.fullVisibilityThreshold,u=l===void 0?.6:l,d=r.keepUpright,c=d===void 0?!0:d,h=i==="scaled",g=n.some(function(y){return y.hasSharpCorners}),v=fn(),_=ct([].concat(oe(n),[v])),b=Gn(_),f=`#version 300 es

// ============================================================================
// Attributes - Per Character (Instanced)
// ============================================================================

// Edge geometry: indices for texture lookup
// Edge data (source/target node indices, thickness, head/tail ratios) is fetched from edge data texture
// Edge path attributes (curvature, etc.) are fetched from edge attribute texture
in float a_edgeIndex;       // Index into edge data texture
in float a_edgeAttrIndex;   // Index into edge attribute texture (for curvature, etc.)
in float a_baseFontSize;    // Base font size in pixels (per-label)

// Character metrics (in glyph units = atlas font size pixels)
in vec4 a_charMetrics;      // (charTextOffset, charAdvance, totalTextWidth, positionMode)
in vec4 a_charDims;         // (charSize.x, charSize.y, charOffset.x, charOffset.y)

// Atlas texture coordinates
in vec4 a_texCoords;        // (x, y, width, height) in atlas pixels

// Label parameters
in vec2 a_labelParams;      // (margin, unused)

// Appearance
in vec4 a_color;            // Character color (RGBA, normalized)
`.concat(e?"in vec4 a_borderColor;      // Border color (RGBA, normalized)":"",`

// ============================================================================
// Attributes - Per Vertex (Constant)
// ============================================================================

in vec2 a_quadCorner;       // Quad corner: (0,0), (1,0), (0,1), (1,1)

// ============================================================================
// Uniforms
// ============================================================================

uniform mat3 u_matrix;
uniform float u_sizeRatio;
uniform float u_correctionRatio;
uniform float u_pixelRatio;
uniform float u_cameraAngle;    // Required by node shape SDFs
// u_sdfBufferPixels kept for ABI compatibility but unused in shader
uniform float u_sdfBufferPixels;
uniform vec2 u_resolution;
uniform vec2 u_atlasSize;
uniform sampler2D u_nodeDataTexture; // Shared texture with node position/size/shape data
uniform int u_nodeDataTextureWidth;  // Width of 2D node data texture for coordinate calculation
uniform sampler2D u_edgeDataTexture; // Shared texture with edge data
uniform int u_edgeDataTextureWidth;  // Width of 2D edge data texture for coordinate calculation
uniform sampler2D u_edgeFrameTexture; // Per-edge clamp (tStart, tEnd, straightenFactor, pathLength)
uniform int u_edgeFrameTextureWidth;
`).concat(h?"uniform float u_zoomSizeRatio;  // Zoom-based size ratio from zoomToSizeRatioFunction":"",`

// Edge path attribute texture uniforms (for curvature and other path attributes)
`).concat(b.uniformDeclarations,`

// ============================================================================
// Varyings
// ============================================================================

out vec2 v_texCoord;
out vec4 v_color;
`).concat(e?"out vec4 v_borderColor;":"",`
out float v_edgeFade;  // 0 = fully visible, 1 = fully faded (outside body)
out float v_alphaModifier;  // 0-1 based on label visibility ratio
out float v_fontScale;  // Ratio of rendered font size to atlas font size
`).concat(e?"out float v_positionMode;  // Position mode for conditional border (0=over needs border)":"",`

// ============================================================================
// Constants
// ============================================================================

const float bias = 255.0 / 254.0;
const float FADE_WIDTH_PIXELS = 15.0;  // Width of fade gradient in pixels
const float ATLAS_FONT_SIZE = `).concat(Oe(ah),`;  // Base font size used in SDF atlas
const float VERTICAL_CENTER_RATIO = `).concat(Oe(ih),`;  // Baseline to visual center ratio

// ============================================================================
// Path Attribute Variables (set in main, used by path functions)
// ============================================================================
// Path attributes are fetched from the edge attribute texture and stored in
// variables with v_ prefix (e.g., v_curvature) for path functions to access.
`).concat(b.vertexVaryingDeclarations.replace(/out /g,""),`

// Node size variables (set in main, used by some path functions like loops).
// These mirror the v_sourceNodeSize / v_targetNodeSize varyings in generator.ts,
// but are plain floats here since the label shader is vertex-only.
float v_sourceNodeSize;
float v_targetNodeSize;

// Shared preamble: shape SDFs, path functions + selectors, clamp, helpers.
`).concat(Ps({paths:n,minVisibilityThreshold:o,fullVisibilityThreshold:u}),`

// ============================================================================
// Main
// ============================================================================

void main() {
  // -------------------------------------------------------------------------
  // Fetch edge data from edge texture (2 texels per edge)
  // -------------------------------------------------------------------------
  // Texel 0: sourceNodeIndex, targetNodeIndex, thickness, reserved
  // Texel 1: headLengthRatio, tailLengthRatio, pathId, extremityIds
  int edgeIdx = int(a_edgeIndex);
  int texel0Idx = edgeIdx * 2;
  int texel1Idx = edgeIdx * 2 + 1;
  ivec2 edgeTexCoord0 = ivec2(texel0Idx % u_edgeDataTextureWidth, texel0Idx / u_edgeDataTextureWidth);
  ivec2 edgeTexCoord1 = ivec2(texel1Idx % u_edgeDataTextureWidth, texel1Idx / u_edgeDataTextureWidth);
  vec4 edgeData0 = texelFetch(u_edgeDataTexture, edgeTexCoord0, 0);
  vec4 edgeData1 = texelFetch(u_edgeDataTexture, edgeTexCoord1, 0);

  // Unpack edge data
  int srcIdx = int(edgeData0.x);
  int tgtIdx = int(edgeData0.y);
  float thickness = edgeData0.z;
  // edgeData0.w is reserved
  float headLengthRatio = edgeData1.x;
  float tailLengthRatio = edgeData1.y;
  int pathId = int(edgeData1.z);  // Path type for multi-path support
  float baseFontSize = a_baseFontSize;

  // -------------------------------------------------------------------------
  // Fetch path attributes from edge attribute texture
  // -------------------------------------------------------------------------
  // Note: The fetch code uses 'edgeIdx' variable, so we set it to the attribute texture index
  {
    int edgeIdx = int(a_edgeAttrIndex);  // Use attribute texture index for path attributes
`).concat(b.fetchCode,`
`).concat(b.varyingAssignments,`
  }

  // -------------------------------------------------------------------------
  // Fetch node data from node texture (geometry texel + rotation-flags texel)
  // -------------------------------------------------------------------------
  vec4 srcNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, srcIdx);
  vec4 tgtNodeData = readNodeData(u_nodeDataTexture, u_nodeDataTextureWidth, tgtIdx);

  vec2 source = srcNodeData.xy;
  vec2 target = tgtNodeData.xy;
  float sourceSize = srcNodeData.z;
  float targetSize = tgtNodeData.z;
  v_sourceNodeSize = sourceSize;
  v_targetNodeSize = targetSize;
  float charTextOffset = a_charMetrics.x;
  float charAdvance = a_charMetrics.y;
  float totalTextWidth = a_charMetrics.z;
  float positionMode = a_charMetrics.w;
  vec2 charSize = a_charDims.xy;
  vec2 charOffset = a_charDims.zw;
  float margin = a_labelParams.x;

  // -------------------------------------------------------------------------
  // Compute pixel-to-graph conversion (for fixed font size mode)
  // -------------------------------------------------------------------------
  // This converts screen pixels to graph units such that N pixels on screen
  // becomes N pixels regardless of zoom level.
  // matrixScaleX is how much the matrix scales graph units to clip space
  float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
  float pixelToGraph = 2.0 / (matrixScaleX * u_resolution.x);

  // -------------------------------------------------------------------------
  // Step 1: Convert thickness to WebGL units
  // -------------------------------------------------------------------------
  float webGLThickness = thickness * u_correctionRatio / u_sizeRatio;

  // -------------------------------------------------------------------------
  // Step 2: Compute body bounds (truncated at node boundaries + extremities)
  // -------------------------------------------------------------------------
  vec4 edgeClamp = readFrameTexel(u_edgeFrameTexture, u_edgeFrameTextureWidth, edgeIdx);
  vec3 bodyBounds = computeEdgeLabelBodyBounds(
    edgeClamp.x, edgeClamp.y, edgeClamp.w,
    webGLThickness, headLengthRatio, tailLengthRatio
  );
  float bodyStartDist = bodyBounds.x;
  float bodyEndDist = bodyBounds.y;
  float bodyLength = bodyBounds.z;

  // -------------------------------------------------------------------------
  // Step 3: Compute font scale and text dimensions
  // -------------------------------------------------------------------------
  // Font size modes:
  // - "fixed": Constant pixel size regardless of zoom, using pixelToGraph conversion
  // - "scaled": Scales with zoom using zoomToSizeRatioFunction
  `).concat(h?`// Scaled mode: font scales with zoom
  float fontScale = baseFontSize / ATLAS_FONT_SIZE * u_zoomSizeRatio;
  // Convert glyph-unit metrics to WebGL units (scales with zoom)
  float textWidthWebGL = totalTextWidth * fontScale * u_correctionRatio / u_sizeRatio;
  float charOffsetWebGL = charTextOffset * fontScale * u_correctionRatio / u_sizeRatio;
  float charAdvanceWebGL = charAdvance * fontScale * u_correctionRatio / u_sizeRatio;`:`// Fixed mode: font stays constant in screen pixels
  float fontScale = baseFontSize / ATLAS_FONT_SIZE;
  // Convert glyph-unit metrics to graph units using pixelToGraph (zoom-independent)
  float textWidthWebGL = totalTextWidth * fontScale * pixelToGraph;
  float charOffsetWebGL = charTextOffset * fontScale * pixelToGraph;
  float charAdvanceWebGL = charAdvance * fontScale * pixelToGraph;`,`

  // Font scale varying for fragment shader gamma scaling.
  // Ratio of rendered font size to atlas font size — used to tighten the
  // anti-aliasing band for large labels so they stay sharp.
  v_fontScale = fontScale;

  // -------------------------------------------------------------------------
  // Step 4: Alpha modifier from how much of the label fits in the body
  // -------------------------------------------------------------------------
  float alphaModifier = computeEdgeLabelAlpha(bodyLength, textWidthWebGL);

  // -------------------------------------------------------------------------
  // Step 5: Compute character center offset (truncation check moved to after curvature adjustment)
  // -------------------------------------------------------------------------
  // Body center in arc distance
  float bodyCenterDist = (bodyStartDist + bodyEndDist) * 0.5;

  float centerT = queryPathTAtDistance(pathId, bodyCenterDist, source, target);
  float screenDir = computeEdgeLabelScreenDir(pathId, centerT, source, target, u_matrix);

  // Reversed labels lay their characters out from target to source
  float readingSign = `).concat(c?"screenDir":"1.0",`;

  // Character center position relative to label center (on centerline, before curvature adjustment)
  float charCenterOffset = readingSign * (charOffsetWebGL + charAdvanceWebGL * 0.5 - textWidthWebGL * 0.5);

  // -------------------------------------------------------------------------
  // Step 6: Compute perpendicular offset based on position mode
  // -------------------------------------------------------------------------
  // Position modes: 0=over, 1=above, 2=below, 3=auto
  // Needed early for curvature-adaptive character spacing in Step 7
  float halfThickness = webGLThickness * 0.5;
  `).concat(h?`// Scaled mode: margin and text height scale with zoom (same factor as font)
  float marginWebGL = margin * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;
  float halfTextHeight = baseFontSize * 0.35 * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;`:`// Fixed mode: margin and text height stay constant in screen pixels
  float marginWebGL = margin * pixelToGraph;
  float halfTextHeight = baseFontSize * 0.35 * pixelToGraph;`,`
  float perpOffset = computeEdgeLabelPerpOffset(
    positionMode, halfThickness, marginWebGL, halfTextHeight, readingSign, screenDir
  );

  // -------------------------------------------------------------------------
  // Step 7: Position character on path using offset path traversal
  // -------------------------------------------------------------------------
  // For "over" mode (perpOffset = 0), use simple centerline placement
  // For above/below modes, walk along the offset path to find correct position
  float charT;

  if (perpOffset == 0.0) {
    // Simple case: place on centerline
    float charArcDist = bodyCenterDist + charCenterOffset;
    charT = queryPathTAtDistance(pathId, charArcDist, source, target);
  } else {
    // Offset path traversal: walk along the offset curve to find character position
    // This ensures even character spacing regardless of curvature

    `).concat(g?`// -----------------------------------------------------------------------
    // Corner skip setup for step/taxi edges with above/below labels
    // -----------------------------------------------------------------------
    // At concave corners (inner side of the bend), characters would bunch up
    // because the offset path has near-zero arc length. We detect corner
    // crossings during the offset path traversal and add skip distance.

    // Get corner t values and concavity
    vec2 cornerTs = queryGetCornerTs(pathId, source, target);
    vec2 concavity = queryGetCornerConcavity(pathId, source, target, perpOffset);

    // Skip distance in graph units, proportional to on-screen font size
    // For fixed mode: use pixelToGraph so gap stays constant regardless of zoom
    // For scaled mode: use the same conversion as text width
    `.concat(h?"float skipDistGraph = STEP_INNER_CORNER_SKIP_FACTOR * baseFontSize * u_zoomSizeRatio * u_correctionRatio / u_sizeRatio;":"float skipDistGraph = STEP_INNER_CORNER_SKIP_FACTOR * baseFontSize * pixelToGraph;",`

    // Corner t values for detecting crossings during traversal
    float corner1T = cornerTs.x;
    float corner2T = cornerTs.y;
    bool corner1IsConcave = concavity.x > 0.5;
    bool corner2IsConcave = concavity.y > 0.5;`):"",`

    // Target distance along offset path from center
    float targetOffsetDist = abs(charCenterOffset);

    // Handle center character (charCenterOffset ≈ 0) - no search needed
    if (targetOffsetDist < 0.0001) {
      charT = centerT;
    } else {
      vec2 centerPos = queryPathPosition(pathId, centerT, source, target);
      vec2 centerNormal = queryPathNormal(pathId, centerT, source, target);
      vec2 offsetCenter = centerPos + centerNormal * perpOffset;

      float searchDir = charCenterOffset > 0.0 ? 1.0 : -1.0;

      // Search bounds (t values for body start and end)
      float tBodyStart = queryPathTAtDistance(pathId, bodyStartDist, source, target);
      float tBodyEnd = queryPathTAtDistance(pathId, bodyEndDist, source, target);

      // Walk along offset path to find character position
      float accumDist = 0.0;
      vec2 prevOffsetPos = offsetCenter;
      float prevT = centerT;
      float foundT = centerT;

      // Search range depends on direction
      float tSearchEnd = searchDir > 0.0 ? tBodyEnd : tBodyStart;

      `).concat(g?`// Track which concave corners we've crossed to add skip distance
      bool crossedCorner1 = false;
      bool crossedCorner2 = false;
      float effectiveTargetDist = targetOffsetDist;`:"",`

      const int STEPS = 32;
      for (int i = 1; i <= STEPS; i++) {
        // Step along centerline t, from center toward target
        float stepT = centerT + searchDir * float(i) * abs(tSearchEnd - centerT) / float(STEPS);

        `).concat(g?`// Check for concave corner crossings and add skip distance
        // Corner 1 crossing check
        if (corner1IsConcave && !crossedCorner1) {
          bool crossingCorner1 = (searchDir > 0.0)
            ? (prevT < corner1T && stepT >= corner1T)
            : (prevT > corner1T && stepT <= corner1T);
          if (crossingCorner1) {
            crossedCorner1 = true;
            effectiveTargetDist += skipDistGraph;
          }
        }

        // Corner 2 crossing check
        if (corner2IsConcave && !crossedCorner2) {
          bool crossingCorner2 = (searchDir > 0.0)
            ? (prevT < corner2T && stepT >= corner2T)
            : (prevT > corner2T && stepT <= corner2T);
          if (crossingCorner2) {
            crossedCorner2 = true;
            effectiveTargetDist += skipDistGraph;
          }
        }`:"",`

        // Compute offset position at this t
        vec2 stepPos = queryPathPosition(pathId, stepT, source, target);
        vec2 stepNormal = queryPathNormal(pathId, stepT, source, target);
        vec2 offsetPos = stepPos + stepNormal * perpOffset;

        // Distance along offset path
        float segDist = length(offsetPos - prevOffsetPos);

        `).concat(g?`if (accumDist + segDist >= effectiveTargetDist) {
          // Interpolate within segment to find exact t
          float remaining = effectiveTargetDist - accumDist;
          float segT = remaining / max(segDist, 0.0001);
          foundT = mix(prevT, stepT, segT);
          break;
        }`:`if (accumDist + segDist >= targetOffsetDist) {
          // Interpolate within segment to find exact t
          float remaining = targetOffsetDist - accumDist;
          float segT = remaining / max(segDist, 0.0001);
          foundT = mix(prevT, stepT, segT);
          break;
        }`,`

        accumDist += segDist;
        prevOffsetPos = offsetPos;
        prevT = stepT;
        // Update foundT to last valid position in case loop exhausts without finding target
        foundT = stepT;
      }

      charT = foundT;
    }
  }

  // Get position and tangent at final character position
  vec2 pathPos = queryPathPosition(pathId, charT, source, target);
  vec2 tangent = queryPathTangent(pathId, charT, source, target);

  // Compute perpendicular direction (90 degrees from tangent)
  vec2 perpDir = vec2(-tangent.y, tangent.x);

  // Apply perpendicular offset to path position
  vec2 offsetPathPos = pathPos + perpDir * perpOffset;

  // -------------------------------------------------------------------------
  // Step 8: Build character quad
  // -------------------------------------------------------------------------
  // Character size in screen pixels
  vec2 charSizePixels = charSize * fontScale;

  // Character offset from origin to the atlas region's top-left corner.
  // bearingX/bearingY already include the SDF buffer.
  vec2 charOffsetPixels = charOffset * fontScale;

  // The character's local X offset from pathPos (which is at character center)
  float charLocalX = -charAdvance * 0.5 * fontScale;

  // Build quad position:
  // - Start at character origin (charLocalX on X axis, 0 on Y axis = baseline)
  // - Add bearing offset to get to atlas region corner
  // - Add quad corner * size to get vertex position
  vec2 quadPos;
  quadPos.x = charLocalX + charOffsetPixels.x + a_quadCorner.x * charSizePixels.x;
  // charOffset.y = -bearingY (negated), so -charOffsetPixels.y = bearingY * fontScale
  // (distance from baseline to atlas region top, positive = upward)
  // Quad corner (0,0) = bottom-left, (1,1) = top-right
  quadPos.y = -charOffsetPixels.y - charSizePixels.y * (1.0 - a_quadCorner.y);

  // Center vertically on the path by offsetting by half the visual text height
  // VERTICAL_CENTER_RATIO is the distance from baseline to visual center as a ratio of atlas font size
  float verticalCenterOffset = VERTICAL_CENTER_RATIO * ATLAS_FONT_SIZE * fontScale;
  quadPos.y -= verticalCenterOffset;

  // -------------------------------------------------------------------------
  // Step 9: Rotate quad to align with tangent
  // -------------------------------------------------------------------------
  // Rotation matrix from the reading direction
  // readingDir = (cos(angle), sin(angle)), so we can build rotation directly
  vec2 readingDir = tangent * readingSign;
  mat2 rotation = mat2(readingDir.x, readingDir.y, -readingDir.y, readingDir.x);

  // Convert pixel offset to WebGL units for rotation
  `).concat(h?"vec2 quadPosWebGL = quadPos * u_correctionRatio / u_sizeRatio; // Scaled mode":"vec2 quadPosWebGL = quadPos * pixelToGraph; // Fixed mode: use pixelToGraph for zoom-independent size",`

  // Rotate around character center on path
  vec2 rotatedOffset = rotation * quadPosWebGL;

  // Final position in graph space (using offset path position for above/below modes)
  vec2 worldPos = offsetPathPos + rotatedOffset;

  // -------------------------------------------------------------------------
  // Step 10: Transform to clip space
  // -------------------------------------------------------------------------
  vec3 clipPos = u_matrix * vec3(worldPos, 1.0);
  gl_Position = vec4(clipPos.xy, 0.0, 1.0);

  // -------------------------------------------------------------------------
  // Step 11: Texture coordinates
  // -------------------------------------------------------------------------
  // Flip Y for texture coordinates (texture Y goes down, quad Y goes up)
  vec2 texCorner = vec2(a_quadCorner.x, 1.0 - a_quadCorner.y);
  v_texCoord = (a_texCoords.xy + texCorner * a_texCoords.zw) / u_atlasSize;

  // -------------------------------------------------------------------------
  // Step 12: Pass color, border color, and alpha modifier
  // -------------------------------------------------------------------------
  v_color = a_color;
  v_color.a *= bias;
`).concat(e?`  v_borderColor = a_borderColor;
  v_borderColor.a *= bias;
  v_positionMode = positionMode;`:"",`
  v_alphaModifier = alphaModifier;

  // -------------------------------------------------------------------------
  // Step 13: Compute edge fade for soft truncation
  // -------------------------------------------------------------------------
  // Convert fade width from pixels to WebGL units
  `).concat(h?"float fadeWidthWebGL = FADE_WIDTH_PIXELS * u_correctionRatio / u_sizeRatio;":"float fadeWidthWebGL = FADE_WIDTH_PIXELS * pixelToGraph;",`

  // Compute the arc position of THIS VERTEX (not just character center)
  // The quad extends from charCenter - advance/2 to charCenter + advance/2
  // a_quadCorner.x is 0 for left edge, 1 for right edge
  float vertexLocalOffset = readingSign * (a_quadCorner.x - 0.5) * charAdvanceWebGL;
  float vertexArcOffset = charCenterOffset + vertexLocalOffset;

  // Compute distance from body edges (positive = inside body, negative = outside)
  float halfBody = bodyLength * 0.5;
  float distFromStart = vertexArcOffset + halfBody;  // Distance from body start edge
  float distFromEnd = halfBody - vertexArcOffset;    // Distance from body end edge
  float distFromEdge = min(distFromStart, distFromEnd);

  // Compute fade: 0 = fully visible (deep inside body), 1 = fully faded (at body edge)
  // Fade goes from 0 (at 2*fadeWidth inside) to 1 (at body edge)
  // This ensures text is fully transparent before reaching extremities
  v_edgeFade = 1.0 - smoothstep(0.0, fadeWidthWebGL * 2.0, distFromEdge);
}
`);return f}function sh(){var r=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},n=r.hasBorder,t=n===void 0?!1:n,e=`#version 300 es
precision highp float;

in vec2 v_texCoord;
in vec4 v_color;
`.concat(t?"in vec4 v_borderColor;":"",`
in float v_edgeFade;  // 0 = fully visible, 1 = fully faded
in float v_alphaModifier;  // 0-1 based on label visibility ratio
in float v_fontScale;  // Ratio of rendered font size to atlas font size
`).concat(t?"in float v_positionMode;  // Position mode (0=over, 1=above, 2=below, 3=auto)":"",`

uniform sampler2D u_atlas;
uniform float u_gamma;
uniform float u_sdfBuffer;
uniform float u_pixelRatio;
`).concat(t?"uniform float u_borderWidth;  // Border width in SDF units (normalized)":"",`

// Fragment output (single target - picking handled via separate pass)
out vec4 fragColor;

void main() {
  #ifdef PICKING_MODE
    // Edge labels are not pickable - discard all fragments in picking mode
    fragColor = vec4(0.0);
    discard;
  #else
  // SDF stores normalized distance: 0.5 = on edge, >0.5 = inside glyph
  float sdfValue = texture(u_atlas, v_texCoord).a;

  // Edge threshold accounting for SDF buffer padding
  float edge = 1.0 - u_sdfBuffer;

  // Scale gamma inversely with font scale so small labels get a wider AA band
  // (smoother) and large labels get a tighter band (sharper).
  float aaWidth = u_gamma / (u_pixelRatio * v_fontScale);

  // Apply edge fade for soft truncation at body boundaries
  // Also apply visibility-based alpha modifier for short edge labels
  float edgeAlpha = (1.0 - v_edgeFade) * v_alphaModifier;

`).concat(t?`  // Fill alpha: fully opaque inside the glyph
  float fillAlpha = smoothstep(edge - aaWidth, edge + aaWidth, sdfValue);

  // Only apply border for "over" position mode (v_positionMode == 0.0)
  // Labels positioned above/below/auto don't overlap the edge line and don't need borders
  if (v_positionMode < 0.5) {
    // Border rendering: compute alpha for both fill and border regions
    // Border extends from (edge - borderWidth) to edge
    float borderEdge = edge - u_borderWidth;

    // Border alpha: opaque in the border region (between borderEdge and edge)
    float borderAlpha = smoothstep(borderEdge - aaWidth, borderEdge + aaWidth, sdfValue);

    // Composite: fill on top of border
    // Border is visible where borderAlpha > 0 but fillAlpha < 1
    vec3 borderColorPremult = v_borderColor.rgb * v_borderColor.a * borderAlpha * edgeAlpha;
    vec3 fillColorPremult = v_color.rgb * v_color.a * fillAlpha * edgeAlpha;

    // Blend fill over border (fill replaces border where fill is opaque)
    float finalBorderAlpha = borderAlpha * (1.0 - fillAlpha);
    vec3 finalColor = fillColorPremult + v_borderColor.rgb * v_borderColor.a * finalBorderAlpha * edgeAlpha;
    float finalAlpha = (v_color.a * fillAlpha + v_borderColor.a * finalBorderAlpha) * edgeAlpha;

    fragColor = vec4(finalColor, finalAlpha);
  } else {
    // No border for above/below/auto positions - simple text rendering
    float finalAlpha = v_color.a * fillAlpha * edgeAlpha;
    fragColor = vec4(v_color.rgb * finalAlpha, finalAlpha);
  }`:`  // Smooth transition from transparent to opaque at glyph edge
  float alpha = smoothstep(edge - aaWidth, edge + aaWidth, sdfValue);

  // Premultiplied alpha output
  float finalAlpha = v_color.a * alpha * edgeAlpha;
  fragColor = vec4(v_color.rgb * finalAlpha, finalAlpha);`,`
  #endif
}
`);return e}function lh(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"fixed",e=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_sdfBufferPixels","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"];t==="scaled"&&e.push("u_zoomSizeRatio"),n&&e.push("u_borderWidth");var a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.uniforms),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;e.includes(u.name)||e.push(u.name)}}catch(d){o.e(d)}finally{o.f()}}}catch(d){a.e(d)}finally{a.f()}return e}function uh(r){var n=r.hasBorder,t=n===void 0?!1:n,e=r.fontSizeMode,a=e===void 0?"fixed":e;return{vertexShader:oh(r),fragmentShader:sh({hasBorder:t}),uniforms:lh(r.paths,t,a)}}var dh=new Map;function ch(r){switch(r){case"over":return 0;case"above":return 1;case"below":return 2;case"auto":return 3;default:return 0}}function hh(r,n,t,e){var a=e.color,i=e.margin,s=e.textBorder,o=Fs(e),l=o.paths,u=o.fontSizeMode,d=o.minVisibilityThreshold,c=o.fullVisibilityThreshold,h=o.keepUpright,g=!!s,v=uh({paths:l,hasBorder:g,fontSizeMode:u,minVisibilityThreshold:d,fullVisibilityThreshold:c,keepUpright:h}),_=(function(b){function f(y,m,p){var x;Te(this,f),x=Xe(this,f,[y,m,p]),F(x,"atlasTexture",null),F(x,"atlasNeedsUpdate",!1),F(x,"refreshTimeout",null),F(x,"labelGlyphCache",new Map),F(x,"edgeAttributeTexture",null);var T=fn();if(x.attributeLayout=ct([].concat(oe(l),[T])),x.attrDescriptors=xr([].concat(oe(l),[T]),x.attributeLayout),x.edgeAttributeTexture=new yr(y,x.attributeLayout),x.packedAttributeData=new Float32Array(x.attributeLayout.floatsPerItem),x.atlasManager=new ln,x.gamma=.025,x.sdfBuffer=xt.cutoff,x.atlasTexture=y.createTexture(),!x.atlasTexture)throw new Error("EdgeLabelProgram: failed to create atlas texture");y.bindTexture(y.TEXTURE_2D,x.atlasTexture),y.texParameteri(y.TEXTURE_2D,y.TEXTURE_WRAP_S,y.CLAMP_TO_EDGE),y.texParameteri(y.TEXTURE_2D,y.TEXTURE_WRAP_T,y.CLAMP_TO_EDGE),y.texParameteri(y.TEXTURE_2D,y.TEXTURE_MIN_FILTER,y.LINEAR),y.texParameteri(y.TEXTURE_2D,y.TEXTURE_MAG_FILTER,y.LINEAR),y.bindTexture(y.TEXTURE_2D,null),x.atlasManager.on(ln.ATLAS_UPDATED_EVENT,function(){x.atlasNeedsUpdate=!0,x.refreshTimeout!==null&&clearTimeout(x.refreshTimeout),x.refreshTimeout=setTimeout(function(){x.refreshTimeout=null,x.renderer.refresh()},0)});var E={family:"sans-serif",weight:"normal",style:"normal"};return x.defaultFontKey=x.atlasManager.registerFont(E),x}return Ye(f,b),Se(f,[{key:"getDefinition",value:function(){var m=WebGL2RenderingContext,p=m.FLOAT,x=m.UNSIGNED_BYTE,T=m.TRIANGLE_STRIP,E=new Set,A=[],C=$(l),R;try{for(C.s();!(R=C.n()).done;){var z=R.value,k=$(z.attributes),S;try{for(k.s();!(S=k.n()).done;){var N=S.value,M=N.name.startsWith("a_")?N.name:"a_".concat(N.name);E.has(M)||(E.add(M),A.push({name:M,size:N.size,type:N.type}))}}catch(I){k.e(I)}finally{k.f()}}}catch(I){C.e(I)}finally{C.f()}return{VERTICES:4,VERTEX_SHADER_SOURCE:v.vertexShader,FRAGMENT_SHADER_SOURCE:v.fragmentShader,METHOD:T,UNIFORMS:v.uniforms,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:p},{name:"a_edgeAttrIndex",size:1,type:p},{name:"a_baseFontSize",size:1,type:p},{name:"a_charMetrics",size:4,type:p},{name:"a_charDims",size:4,type:p},{name:"a_texCoords",size:4,type:p},{name:"a_labelParams",size:2,type:p},{name:"a_color",size:4,type:x,normalized:!0}].concat(oe(g?[{name:"a_borderColor",size:4,type:x,normalized:!0}]:[]),oe(A.filter(function(I){return!["a_curvature","curvature"].includes(I.name)}))),CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:p}],CONSTANT_DATA:[[0,0],[1,0],[0,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(m,p){if(p.hidden||!p.text){this.labelGlyphCache.delete(m);return}var x=p.text,T=p.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(x,T);var E=[],A=[],C=0,R=$(x),z;try{for(R.s();!(z=R.n()).done;){var k=z.value,S=k.codePointAt(0);if(S===void 0){E.push(void 0),A.push(C);continue}var N=this.atlasManager.getGlyph(S,T);E.push(N),A.push(C),N&&(C+=N.advance)}}catch(M){R.e(M)}finally{R.f()}this.labelGlyphCache.set(m,{glyphs:E,xOffsets:A,totalWidth:C})}},{key:"processCharacter",value:function(m,p,x,T){var E,A,C,R=this.floats,z=this.STRIDE,k=m*z,S=this.labelGlyphCache.get(p.parentKey);if(!S||!S.glyphs[T]){for(var N=0;N<z;N++)R[k+N]=0;return}var M=S.glyphs[T],I=S.xOffsets[T],w=f.labelColor,P=w&&Le(w)==="object"&&"color"in w&&w.color?w.color:p.color,L=yt(P),W=k;R[W++]=p.edgeIndex,R[W++]=(E=(A=this.edgeAttributeTexture)===null||A===void 0?void 0:A.getIndex(p.parentKey))!==null&&E!==void 0?E:0,R[W++]=p.size,R[W++]=I,R[W++]=M.advance,R[W++]=S.totalWidth,R[W++]=ch(p.position),R[W++]=M.atlasWidth,R[W++]=M.atlasHeight,R[W++]=M.bearingX,R[W++]=-M.bearingY,R[W++]=M.atlasX,R[W++]=M.atlasY,R[W++]=M.atlasWidth,R[W++]=M.atlasHeight;var H=(C=f.labelMargin)!==null&&C!==void 0?C:p.margin;if(R[W++]=H,R[W++]=0,R[W++]=L,g&&s){var j;typeof s.color=="string"?j=s.color:j=s.color.color||"#ffffff",R[W++]=yt(j)}var U=new Set,q=$(l),Z;try{for(q.s();!(Z=q.n()).done;){var ce=Z.value,pe=$(ce.attributes),Ee;try{for(pe.s();!(Ee=pe.n()).done;){var Ie=Ee.value,se=Ie.name.startsWith("a_")?Ie.name.slice(2):Ie.name;if(se!=="curvature"&&!U.has(se)){U.add(se);for(var te=0;te<Ie.size;te++)R[W++]=0}}}catch(ne){pe.e(ne)}finally{pe.f()}}}catch(ne){q.e(ne)}finally{q.f()}}},{key:"processEdgeLabel",value:function(m,p,x){if(this.prepareLabelGlyphs(m,x),this.edgeAttributeTexture&&!x.hidden&&x.text){this.edgeAttributeTexture.allocate(m);var T=this.packedAttributeData;_r(this.attrDescriptors,x.edgeAttributes,T,"",dh,0),this.edgeAttributeTexture.updateAllAttributes(m,T)}return qe(f,"processLabel",this)([m,p,x])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var m=this.normalProgram.gl,p=this.atlasManager.getTextures();if(p.length!==0){var x=p[0];m.bindTexture(m.TEXTURE_2D,this.atlasTexture),m.texImage2D(m.TEXTURE_2D,0,m.RGBA,x.width,x.height,0,m.RGBA,m.UNSIGNED_BYTE,x.data),m.bindTexture(m.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(m,p){var x=p.gl,T=p.uniformLocations,E=this.atlasManager.getTextures(),A=E.length>0?[E[0].width,E[0].height]:[1,1];if(x.uniformMatrix3fv(T.u_matrix,!1,m.matrix),x.uniform1f(T.u_sizeRatio,m.sizeRatio),x.uniform1f(T.u_correctionRatio,m.correctionRatio),x.uniform1f(T.u_pixelRatio,m.pixelRatio),x.uniform1f(T.u_cameraAngle,m.cameraAngle),x.uniform1f(T.u_sdfBufferPixels,xt.buffer),x.uniform2f(T.u_resolution,m.width,m.height),x.uniform2f(T.u_atlasSize,A[0],A[1]),x.uniform1f(T.u_gamma,this.gamma),x.uniform1f(T.u_sdfBuffer,this.sdfBuffer),x.activeTexture(x.TEXTURE0),x.bindTexture(x.TEXTURE_2D,this.atlasTexture),x.uniform1i(T.u_atlas,0),T.u_nodeDataTexture!==void 0&&x.uniform1i(T.u_nodeDataTexture,m.nodeDataTextureUnit),T.u_nodeDataTextureWidth!==void 0&&x.uniform1i(T.u_nodeDataTextureWidth,m.nodeDataTextureWidth),T.u_edgeDataTexture!==void 0&&x.uniform1i(T.u_edgeDataTexture,m.edgeDataTextureUnit),T.u_edgeDataTextureWidth!==void 0&&x.uniform1i(T.u_edgeDataTextureWidth,m.edgeDataTextureWidth),T.u_edgeFrameTexture!==void 0&&x.uniform1i(T.u_edgeFrameTexture,m.edgeFrameTextureUnit),T.u_edgeFrameTextureWidth!==void 0&&x.uniform1i(T.u_edgeFrameTextureWidth,m.edgeFrameTextureWidth),g&&s&&T.u_borderWidth!==void 0){var C=s.width/xt.buffer*this.sdfBuffer;x.uniform1f(T.u_borderWidth,C)}if(this.edgeAttributeTexture&&T.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(It),x.uniform1i(T.u_edgeAttributeTexture,It),x.uniform1i(T.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),x.uniform1i(T.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem())),u==="scaled"&&T.u_zoomSizeRatio!==void 0){var R=this.renderer.getSetting("zoomToSizeRatioFunction"),z=1/R(m.zoomRatio);x.uniform1f(T.u_zoomSizeRatio,z)}}},{key:"renderProgram",value:function(m,p){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),this.edgeAttributeTexture&&this.edgeAttributeTexture.upload(),qe(f,"renderProgram",this)([m,p])}},{key:"registerFont",value:function(m){var p=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",x=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:m,weight:p,style:x})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"ensureGlyphsReady",value:function(m,p){var x=p||this.defaultFontKey,T=$(m),E;try{for(T.s();!(E=T.n()).done;){var A=E.value;this.atlasManager.ensureGlyphs(A,x)}}catch(C){T.e(C)}finally{T.f()}this.atlasManager.flush()}},{key:"measureLabelAtlasWidth",value:function(m,p){var x=p||this.defaultFontKey;this.atlasManager.ensureGlyphs(m,x),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var T=0,E=$(m),A;try{for(E.s();!(A=E.n()).done;){var C=A.value,R=C.codePointAt(0);if(R!==void 0){var z=this.atlasManager.getGlyph(R,x);z&&(T+=z.advance)}}}catch(k){E.e(k)}finally{E.f()}return T}},{key:"measureLabel",value:function(m,p,x){var T=this.measureLabelAtlasWidth(m,x),E=p/xt.fontSize;return{width:T*E,height:p,textHeight:p}}},{key:"kill",value:function(){var m=this.normalProgram.gl;this.refreshTimeout!==null&&(clearTimeout(this.refreshTimeout),this.refreshTimeout=null),this.atlasTexture&&(m.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),qe(f,"kill",this)([])}}])})(As);return F(_,"labelColor",a),F(_,"labelMargin",i),new _(r,n,t)}function fh(){var r=`
// No extremity - always returns positive (outside)
float extremity_none(vec2 uv, float lengthRatio, float widthRatio) {
  return 1.0;
}
`;return{name:"none",glsl:r,length:0,widthFactor:1,margin:0,uniforms:[],attributes:[]}}function gh(r,n,t,e,a,i,s){var o,l,u=ks(e),d=u.paths,c=u.layers,h=u.defaultHead,g=u.defaultTail,v=[fh()].concat(oe(u.extremities)),_={},b={};d.forEach(function(k,S){return _[k.name]=S}),v.forEach(function(k,S){return b[k.name]=S});var f=(o=b[h])!==null&&o!==void 0?o:0,y=(l=b[g])!==null&&l!==void 0?l:0,m=null,p=ct([].concat(oe(d),oe(c))),x=(function(k){function S(N,M,I){var w;Te(this,S),m||(m=Mi({paths:d,extremities:v,layers:c,antialias:a})),w=Xe(this,S,[N,M,I]),F(w,"layerLifecycles",new Map),F(w,"needsShaderRegeneration",!1),F(w,"edgeAttributeTexture",null),F(w,"layout",p),F(w,"attrDescriptors",[]),F(w,"lifecycleIndexOffset",d.length),w._pickingBuffer=M,w.edgeAttributeTexture=new yr(N,w.layout),w.packedAttributeData=new Float32Array(w.layout.floatsPerItem),c.forEach(function(L,W){if(L.lifecycle){var H={gl:N,renderer:{refresh:function(){return I.refresh()}},getUniformLocation:function(U){return N.getUniformLocation(w.normalProgram.program,U)},requestShaderRegeneration:function(){w.needsShaderRegeneration=!0},requestRefresh:function(){I.refresh()}};w.layerLifecycles.set(W,L.lifecycle(H))}}),w.layerLifecycles.forEach(function(L){var W;return(W=L.init)===null||W===void 0?void 0:W.call(L)});var P=new Map;return w.layerLifecycles.forEach(function(L,W){L.getAttributeData&&P.set(d.length+W,L)}),w.attrDescriptors=xr([].concat(oe(d),oe(c)),w.layout,P),w}return Ye(S,k),Se(S,[{key:"getAttributeTexture",value:function(){return this.edgeAttributeTexture}},{key:"resolveEdgeIds",value:function(M,I,w){var P=M,L=0,W=f,H=y,j=I?P.selfLoopPath:w&&P.parallelPath?P.parallelPath:P.path;j&&_[j]!==void 0&&(L=_[j]),P.head&&P.head!=="none"&&b[P.head]!==void 0&&(W=b[P.head]),P.tail&&P.tail!=="none"&&b[P.tail]!==void 0&&(H=b[P.tail]);var U=v[W],q=v[H];return{pathId:L,headId:W,tailId:H,headLengthRatio:Lt(U.length)?0:U.length,tailLengthRatio:Lt(q.length)?0:q.length}}},{key:"getDefinition",value:function(){var M=WebGL2RenderingContext,I=M.TRIANGLE_STRIP,w=I,P=m;return{VERTICES:P.verticesPerEdge,VERTEX_SHADER_SOURCE:P.vertexShader,FRAGMENT_SHADER_SOURCE:P.fragmentShader,METHOD:w,UNIFORMS:P.uniforms,ATTRIBUTES:P.attributes,CONSTANT_ATTRIBUTES:P.constantAttributes,CONSTANT_DATA:P.constantData}}},{key:"maybeRegenerateShaders",value:function(){var M=this;if(this.needsShaderRegeneration){this.needsShaderRegeneration=!1;var I=c.map(function(U,q){var Z=M.layerLifecycles.get(q);return Z!=null&&Z.regenerate?Z.regenerate():U});m=Mi({paths:d,extremities:v,layers:I,antialias:this.renderer.getSetting("antialiasEdges")});var w=this.normalProgram.gl,P=this.normalProgram,L=P.program,W=P.buffer,H=P.vertexShader,j=P.fragmentShader;w.deleteProgram(L),w.deleteBuffer(W),w.deleteShader(H),w.deleteShader(j),this.normalProgram=this.getProgramInfo("normal",w,m.vertexShader,m.fragmentShader,this._pickingBuffer)}}},{key:"process",value:function(M,I,w,P,L,W){var H=I*this.STRIDE;if(L.visibility==="hidden"||w.visibility==="hidden"||P.visibility==="hidden"){for(var j=H+this.STRIDE;H<j;H++)this.floats[H]=0;this.floats[I*this.STRIDE]=Es;return}this.processVisibleItem(dr(M),H,w,P,L,W)}},{key:"processVisibleItem",value:function(M,I,w,P,L,W){var H,j=this.floats,U=this.ints;j[I++]=W,j[I++]=yt(L.color),U[I++]=M,j[I++]=(H=L.opacity)!==null&&H!==void 0?H:1;var q=this.packedAttributeData;_r(this.attrDescriptors,L,q,L.color,this.layerLifecycles,this.lifecycleIndexOffset),this.edgeAttributeTexture.updateAllAttributesAtRow(W,q)}},{key:"setUniforms",value:function(M,I){var w=this,P=I.gl,L=I.uniformLocations;L.u_matrix&&P.uniformMatrix3fv(L.u_matrix,!1,M.matrix),L.u_sizeRatio&&P.uniform1f(L.u_sizeRatio,M.sizeRatio),L.u_correctionRatio&&P.uniform1f(L.u_correctionRatio,M.correctionRatio),L.u_zoomRatio&&P.uniform1f(L.u_zoomRatio,M.zoomRatio),L.u_pixelRatio&&P.uniform1f(L.u_pixelRatio,M.pixelRatio),L.u_cameraAngle&&P.uniform1f(L.u_cameraAngle,M.cameraAngle),L.u_feather&&P.uniform1f(L.u_feather,M.antiAliasingFeather),L.u_minEdgeThickness&&P.uniform1f(L.u_minEdgeThickness,M.minEdgeThickness),L.u_pickingPadding&&P.uniform1f(L.u_pickingPadding,M.edgePickingPadding),L.u_nodeDataTexture&&P.uniform1i(L.u_nodeDataTexture,M.nodeDataTextureUnit),L.u_nodeDataTextureWidth&&P.uniform1i(L.u_nodeDataTextureWidth,M.nodeDataTextureWidth),L.u_edgeDataTexture&&P.uniform1i(L.u_edgeDataTexture,M.edgeDataTextureUnit),L.u_edgeDataTextureWidth&&P.uniform1i(L.u_edgeDataTextureWidth,M.edgeDataTextureWidth),L.u_edgeFrameTexture&&P.uniform1i(L.u_edgeFrameTexture,M.edgeFrameTextureUnit),L.u_edgeFrameTextureWidth&&P.uniform1i(L.u_edgeFrameTextureWidth,M.edgeFrameTextureWidth),this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&(this.edgeAttributeTexture.bind(It),L.u_edgeAttributeTexture&&P.uniform1i(L.u_edgeAttributeTexture,It),L.u_edgeAttributeTextureWidth&&P.uniform1i(L.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),L.u_edgeAttributeTexelsPerEdge&&P.uniform1i(L.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()));var W=new Set;d.forEach(function(H){H.uniforms.forEach(function(j){W.has(j.name)||(W.add(j.name),w.setTypedUniform(j,I))})}),v.forEach(function(H){H.uniforms.forEach(function(j){W.has(j.name)||(W.add(j.name),w.setTypedUniform(j,I))})}),c.forEach(function(H){H.uniforms.forEach(function(j){W.has(j.name)||(W.add(j.name),w.setTypedUniform(j,I))})})}},{key:"render",value:function(M,I,w){this.maybeRegenerateShaders(),qe(S,"render",this)([M,I,w])}},{key:"renderProgram",value:function(M,I){this.layerLifecycles.forEach(function(w){var P;return(P=w.beforeRender)===null||P===void 0?void 0:P.call(w)}),qe(S,"renderProgram",this)([M,I])}},{key:"uploadAttributeTexture",value:function(){this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&this.edgeAttributeTexture.upload()}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(M){var I;return(I=M.kill)===null||I===void 0?void 0:I.call(M)}),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),qe(S,"kill",this)([])}}])})(Ft),T=v[f],E=v[y],A=K({paths:d,headLengthRatio:Lt(T.length)?0:T.length,tailLengthRatio:Lt(E.length)?0:E.length},e.label),C=Fs(A),R=function(){return{labelProgram:hh(r,null,t,A),labelBackgroundProgram:rh(r,n,t,{shaderConfig:C})}},z=new Xc(r,{paths:d,extremities:v,layers:c,nodeShapes:i,nodeLayers:s});return{edgeProgram:new x(r,null,t),createLabelPrograms:R,framePass:z}}function ph(r){return Le(r)==="object"&&"uniforms"in r&&Array.isArray(r.uniforms)}function vh(r){return Le(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function mh(r){return Le(r)==="object"&&"uniforms"in r&&"attributes"in r&&"segments"in r}function bh(r){return Le(r)==="object"&&"uniforms"in r&&"attributes"in r&&"length"in r}function yh(r){return Le(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function xh(r){return Le(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function _h(r){return Le(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Th(r){return Le(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Sh(r){if(ph(r))return r;if(xh(r))return{name:r.name,glsl:r.glsl,inradiusFactor:r.inradiusFactor,uniforms:[]};throw new Error("Invalid node shape specification: ".concat(JSON.stringify(r)))}function Eh(r){if(vh(r))return r;if(nd(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid node layer specification: ".concat(JSON.stringify(r)))}function wh(r){if(mh(r))return r;if(_h(r))return{name:r.name,glsl:r.glsl,segments:r.segments,uniforms:[],attributes:[]};throw new Error("Invalid edge path specification: ".concat(JSON.stringify(r)))}function Ah(r){if(yh(r))return r;if(rd(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid edge layer specification: ".concat(JSON.stringify(r)))}function Rh(r){if(bh(r))return r;if(Th(r))return{name:r.name,glsl:r.glsl,length:r.length,widthFactor:r.widthFactor,margin:0,uniforms:[],attributes:[]};throw new Error("Invalid edge extremity specification: ".concat(JSON.stringify(r)))}function Ns(r){var n,t,e=(n=r?.shapes)!==null&&n!==void 0?n:la.shapes,a=(t=r?.layers)!==null&&t!==void 0?t:la.layers,i=e.map(Sh),s=a.map(Eh);if(i.length===0)throw new Error("At least one node shape must be specified.");if(s.length===0)throw new Error("At least one node layer must be specified.");return{shapes:i,layers:s}}function Dh(r){var n,t,e,a=(n=r?.paths)!==null&&n!==void 0?n:rr.paths,i=(t=r?.extremities)!==null&&t!==void 0?t:rr.extremities,s=(e=r?.layers)!==null&&e!==void 0?e:rr.layers,o=a.map(wh),l=i.map(Rh).filter(function(d){return d!==null}),u=s.map(Ah);if(o.length===0)throw new Error("At least one edge path must be specified.");if(u.length===0)throw new Error("At least one edge layer must be specified.");return{paths:o,extremities:l,layers:u}}function Gs(r,n){var t={},e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.variables&&Object.assign(t,i.variables)}}catch(s){e.e(s)}finally{e.f()}return Object.assign(t,n||{}),t}function Ch(r,n,t,e,a){var i=Ns(e),s=i.shapes,o=i.layers,l=Gs(s,e?.variables),u=Dc(r,n,t,{shapes:s,layers:o,label:e?.label,backdrop:e?.backdrop,labelAttachments:e?.labelAttachments},a);return K(K({},u),{},{variables:l})}function kh(r,n,t,e,a,i){var s=Dh(e),o=s.paths,l=s.extremities,u=s.layers,d=Ns(i),c=d.shapes,h=d.layers,g=Gs(o,e?.variables),v=gh(r,n,t,{paths:o,extremities:l,layers:u,defaultHead:e?.defaultHead,defaultTail:e?.defaultTail,label:e?.label},a,c,h);return K(K({},v),{},{variables:g,paths:o})}var Lh=2;function Ph(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:Lh,a=n.canvas,i=a.width,s=a.height,o=t.x,l=t.y,u=t.rowHeight,d=t.maxRowWidth,c={},h=[],g=$(r),v;try{for(g.s();!(v=g.n()).done;){var _=v.value,b=_.width+e,f=_.height+e;if(b>i||f>s||o+b>i&&l+u+f>s){h.push(_);continue}o+b>i&&(d=Math.max(d,o),o=0,l+=u,u=f),_.draw(n,o,l),c[_.key]={x:o,y:l,width:_.width,height:_.height},o+=b,u=Math.max(u,f)}}catch(y){g.e(y)}finally{g.f()}return d=Math.max(d,o),{atlas:c,cursor:{x:o,y:l,rowHeight:u,maxRowWidth:d},remaining:h}}function it(r,n,t,e){var a=Object.defineProperty;try{a({},"",{})}catch{a=0}it=function(i,s,o,l){function u(d,c){it(i,d,function(h){return this._invoke(d,c,h)})}s?a?a(i,s,{value:o,enumerable:!l,configurable:!l,writable:!l}):i[s]=o:(u("next",0),u("throw",1),u("return",2))},it(r,n,t,e)}function st(){var r,n,t=typeof Symbol=="function"?Symbol:{},e=t.iterator||"@@iterator",a=t.toStringTag||"@@toStringTag";function i(g,v,_,b){var f=v&&v.prototype instanceof o?v:o,y=Object.create(f.prototype);return it(y,"_invoke",(function(m,p,x){var T,E,A,C=0,R=x||[],z=!1,k={p:0,n:0,v:r,a:S,f:S.bind(r,4),d:function(N,M){return T=N,E=0,A=r,k.n=M,s}};function S(N,M){for(E=N,A=M,n=0;!z&&C&&!I&&n<R.length;n++){var I,w=R[n],P=k.p,L=w[2];N>3?(I=L===M)&&(A=w[(E=w[4])?5:(E=3,3)],w[4]=w[5]=r):w[0]<=P&&((I=N<2&&P<w[1])?(E=0,k.v=M,k.n=w[1]):P<L&&(I=N<3||w[0]>M||M>L)&&(w[4]=N,w[5]=M,k.n=L,E=0))}if(I||N>1)return s;throw z=!0,M}return function(N,M,I){if(C>1)throw TypeError("Generator is already running");for(z&&M===1&&S(M,I),E=M,A=I;(n=E<2?r:A)||!z;){T||(E?E<3?(E>1&&(k.n=-1),S(E,A)):k.n=A:k.v=A);try{if(C=2,T){if(E||(N="next"),n=T[N]){if(!(n=n.call(T,A)))throw TypeError("iterator result is not an object");if(!n.done)return n;A=n.value,E<2&&(E=0)}else E===1&&(n=T.return)&&n.call(T),E<2&&(A=TypeError("The iterator does not provide a '"+N+"' method"),E=1);T=r}else if((n=(z=k.n<0)?A:m.call(p,k))!==s)break}catch(w){T=r,E=1,A=w}finally{C=1}}return{value:n,done:z}}})(g,_,b),!0),y}var s={};function o(){}function l(){}function u(){}n=Object.getPrototypeOf;var d=[][e]?n(n([][e]())):(it(n={},e,function(){return this}),n),c=u.prototype=o.prototype=Object.create(d);function h(g){return Object.setPrototypeOf?Object.setPrototypeOf(g,u):(g.__proto__=u,it(g,a,"GeneratorFunction")),g.prototype=Object.create(c),g}return l.prototype=u,it(c,"constructor",u),it(u,"constructor",l),l.displayName="GeneratorFunction",it(u,a,"GeneratorFunction"),it(c),it(c,a,"Generator"),it(c,e,function(){return this}),it(c,"toString",function(){return"[object Generator]"}),(st=function(){return{w:i,m:h}})()}function Bi(r,n,t,e,a,i,s){try{var o=r[i](s),l=o.value}catch(u){return void t(u)}o.done?n(l):Promise.resolve(l).then(e,a)}function un(r){return function(){var n=this,t=arguments;return new Promise(function(e,a){var i=r.apply(n,t);function s(l){Bi(i,e,a,s,o,"next",l)}function o(l){Bi(i,e,a,s,o,"throw",l)}s(void 0)})}}var Zn=new Map,Oi=!1;function Ih(r){return new Promise(function(n,t){var e=new FileReader;e.onload=function(){return n(e.result)},e.onerror=t,e.readAsDataURL(r)})}function Fh(r){if(!Zn.has(r)){var n=fetch(r).then(function(t){return t.blob()}).then(Ih).catch(function(){return Zn.delete(r),null});Zn.set(r,n)}return Zn.get(r)}function Nh(r){return pa.apply(this,arguments)}function pa(){return pa=un(st().m(function r(n){var t,e,a;return st().w(function(i){for(;;)switch(i.n){case 0:return t=document.createElement("div"),t.innerHTML=n,e=Array.from(t.querySelectorAll("img[src]")),a=e.filter(function(s){return!s.getAttribute("src").startsWith("data:")}),i.n=1,Promise.all(a.map((function(){var s=un(st().m(function o(l){var u;return st().w(function(d){for(;;)switch(d.n){case 0:return d.n=1,Fh(l.getAttribute("src"));case 1:u=d.v,u&&l.setAttribute("src",u);case 2:return d.a(2)}},o)}));return function(o){return s.apply(this,arguments)}})()));case 1:return i.a(2,t.innerHTML)}},r)})),pa.apply(this,arguments)}function zs(r){return va.apply(this,arguments)}function va(){return va=un(st().m(function r(n){var t,e,a,i,s,o,l,u,d,c,h,g,v,_=arguments;return st().w(function(b){for(;;)switch(b.n){case 0:if(t=_.length>1&&_[1]!==void 0?_[1]:1,e=n instanceof SVGElement?new XMLSerializer().serializeToString(n):n,a=new DOMParser,i=a.parseFromString(e,"image/svg+xml"),s=i.querySelector("svg"),s){b.n=1;break}return b.a(2,null);case 1:if(o=parseFloat(s.getAttribute("width")||""),l=parseFloat(s.getAttribute("height")||""),(!(o>0)||!(l>0))&&(u=s.getAttribute("viewBox"),u&&(d=u.trim().split(/[\s,]+/),o=parseFloat(d[2]),l=parseFloat(d[3]))),!(!(o>0)||!(l>0))){b.n=2;break}return console.warn("Sigma: SVG label attachment has no parseable dimensions — skipped."),b.a(2,null);case 2:return c=Math.ceil(o*t),h=Math.ceil(l*t),g=new Blob([e],{type:"image/svg+xml"}),v=URL.createObjectURL(g),b.a(2,new Promise(function(f){var y=new Image;y.onload=function(){var m=document.createElement("canvas");m.width=c,m.height=h,m.getContext("2d").drawImage(y,0,0,c,h),URL.revokeObjectURL(v);try{m.getContext("2d").getImageData(0,0,1,1)}catch(p){if(p instanceof DOMException&&p.name==="SecurityError"){Oi||(Oi=!0,console.warn('Sigma: A label attachment was skipped because the rendered canvas is tainted. SVG with <foreignObject> (used by the "html" attachment type) is blocked in Chromium and Safari. Use type: "canvas" with Canvas 2D rendering instead.')),f(null);return}throw p}f(m)},y.onerror=function(){URL.revokeObjectURL(v),f(null)},y.src=v}))}},r)})),va.apply(this,arguments)}function Gh(r,n){var t=document.createElement("div");t.style.cssText="position:fixed;left:-99999px;top:0;visibility:hidden;width:max-content;height:max-content",t.innerHTML=(n?"<style>".concat(n,"</style>"):"")+r,document.body.appendChild(t);var e=t.getBoundingClientRect(),a=e.width,i=e.height;return document.body.removeChild(t),{width:Math.ceil(a),height:Math.ceil(i)}}function zh(r,n,t,e){return ma.apply(this,arguments)}function ma(){return ma=un(st().m(function r(n,t,e,a){var i,s,o,l,u,d,c,h,g=arguments;return st().w(function(v){for(;;)switch(v.n){case 0:return i=g.length>4&&g[4]!==void 0?g[4]:1,s=n instanceof HTMLElement?n.outerHTML:n,v.n=1,Nh(s);case 1:return o=v.v,(e==null||a==null)&&(l=Gh(o,t),e=e??l.width,a=a??l.height),u=Math.ceil(e*i),d=Math.ceil(a*i),c=t?"<style>".concat(t,"</style>"):"",h='<svg xmlns="http://www.w3.org/2000/svg" '+'width="'.concat(u,'" height="').concat(d,'" viewBox="0 0 ').concat(e," ").concat(a,'">')+'<foreignObject width="'.concat(e,'" height="').concat(a,'">')+'<body xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0">'.concat(c).concat(o,"</body>")+"</foreignObject></svg>",v.a(2,zs(h,1))}},r)})),ma.apply(this,arguments)}function Mh(r){return ba.apply(this,arguments)}function ba(){return ba=un(st().m(function r(n){var t,e=arguments,a;return st().w(function(i){for(;;)switch(i.n){case 0:t=e.length>1&&e[1]!==void 0?e[1]:1,a=n.type,i.n=a==="canvas"?1:a==="svg"?2:a==="html"?3:4;break;case 1:return i.a(2,n.canvas);case 2:return i.a(2,zs(n.svg,t));case 3:return i.a(2,zh(n.html,n.css,n.width,n.height,t));case 4:return i.a(2)}},r)})),ba.apply(this,arguments)}var en=2048,Wh=(function(){function r(n,t,e){Te(this,r),F(this,"cache",new Map),F(this,"pending",new Set),F(this,"atlas",{}),F(this,"glTexture",null),F(this,"dirty",!0),this.gl=n,this.renderers=t,this.scheduleRender=e,this.packCanvas=document.createElement("canvas"),this.packCanvas.width=en,this.packCanvas.height=en,this.packCtx=this.packCanvas.getContext("2d")}return Se(r,[{key:"renderAttachment",value:function(t,e,a){var i=this,s="".concat(t,":").concat(e);if(!(this.cache.has(s)||this.pending.has(s))){var o=this.renderers[e];if(o){var l=o(a);if(l){this.pending.add(s);var u=a.pixelRatio;Promise.resolve(l).then((function(){var d=un(st().m(function c(h){var g;return st().w(function(v){for(;;)switch(v.n){case 0:if(i.pending.has(s)){v.n=1;break}return v.a(2);case 1:if(i.pending.delete(s),h){v.n=2;break}return v.a(2);case 2:return v.n=3,Mh(h,u);case 3:if(g=v.v,!(!g||g.width===0||g.height===0)){v.n=4;break}return v.a(2);case 4:i.cache.set(s,{image:g,width:g.width,height:g.height}),i.dirty=!0,i.scheduleRender();case 5:return v.a(2)}},c)}));return function(c){return d.apply(this,arguments)}})())}}}}},{key:"regenerateAtlas",value:function(){if(this.dirty){this.dirty=!1;var t=[];if(this.cache.forEach(function(u,d){t.push({key:d,width:u.width,height:u.height,draw:function(h,g,v){h.drawImage(u.image,g,v)}})}),t.length===0){this.atlas={},this.deleteGLTexture();return}var e={x:0,y:0,rowHeight:0,maxRowWidth:0};this.packCtx.clearRect(0,0,en,en);var a=Ph(t,this.packCtx,e),i=a.atlas,s=a.remaining;this.atlas=i,s.length>0&&console.warn("Sigma: ".concat(s.length," label attachment(s) could not fit in the ").concat(en,"x").concat(en," atlas and will not be rendered.")),this.deleteGLTexture();var o=this.gl,l=o.createTexture();o.activeTexture(o.TEXTURE0+Ha),o.bindTexture(o.TEXTURE_2D,l),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,o.RGBA,o.UNSIGNED_BYTE,this.packCanvas),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),this.glTexture=l}}},{key:"bindTexture",value:function(t){if(this.glTexture){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.glTexture)}}},{key:"getEntry",value:function(t,e){var a="".concat(t,":").concat(e);return this.atlas[a]||null}},{key:"invalidateNode",value:function(t){var e="".concat(t,":"),a=$(this.cache.keys()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;s.startsWith(e)&&(this.cache.delete(s),this.dirty=!0)}}catch(d){a.e(d)}finally{a.f()}var o=$(this.pending),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;u.startsWith(e)&&this.pending.delete(u)}}catch(d){o.e(d)}finally{o.f()}}},{key:"restore",value:function(){this.glTexture=null,this.dirty=!0}},{key:"clear",value:function(){this.cache.clear(),this.pending.clear(),this.atlas={},this.dirty=!0,this.deleteGLTexture()}},{key:"kill",value:function(){this.clear(),this.packCanvas=null,this.packCtx=null,this.gl=null}},{key:"deleteGLTexture",value:function(){this.glTexture&&(this.gl.deleteTexture(this.glTexture),this.glTexture=null)}}])})(),Ui=(function(){function r(n){Te(this,r),F(this,"buckets",new Map),F(this,"keyDepth",new Map);var t=$(n),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;this.buckets.set(a,new Set)}}catch(i){t.e(i)}finally{t.f()}}return Se(r,[{key:"has",value:function(t){return this.keyDepth.has(t)}},{key:"getBucket",value:function(t){return this.buckets.get(t)}},{key:"set",value:function(t,e){var a,i=this.keyDepth.get(t);if(i!==e){var s=this.buckets.get(e);if(!s)throw new Error('Sigma: "'.concat(e,'" is not a declared depth layer'));i!==void 0&&((a=this.buckets.get(i))===null||a===void 0||a.delete(t)),s.add(t),this.keyDepth.set(t,e)}}},{key:"remove",value:function(t){var e=this.keyDepth.get(t);e!==void 0&&(this.buckets.get(e).delete(t),this.keyDepth.delete(t))}},{key:"clearAll",value:function(){var t=$(this.buckets.values()),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;a.clear()}}catch(i){t.e(i)}finally{t.f()}this.keyDepth.clear()}},{key:"getSorted",value:function(t,e){var a=this.buckets.get(t);return!a||a.size===0?[]:oe(a).sort(function(i,s){return e(i)-e(s)})}}])})(),Bh=(function(r){function n(t,e){return Te(this,n),Xe(this,n,[t,2,e])}return Ye(n,r),Se(n,[{key:"updateNode",value:function(e,a,i,s,o,l,u,d){var c=this.indexMap.get(e);if(c===void 0)throw new Error('Node "'.concat(e,'" not allocated in NodeDataTexture'));var h=Ht(d),g=ze(h,4),v=g[0],_=g[1],b=g[2],f=g[3],y=c*2*4;this.data[y]=a,this.data[y+1]=i,this.data[y+2]=s,this.data[y+3]=o,this.data[y+4]=l,this.data[y+5]=u,this.data[y+6]=v*65536+_*256+b,this.data[y+7]=f/255,this.markDirty(c)}}])})(Ua),Oh=1024,Uh=1.5,ji=(function(){function r(n,t){var e;if(Te(this,r),F(this,"texture",null),F(this,"framebuffer",null),!n.getExtension("EXT_color_buffer_float"))throw new Error("sigma: EXT_color_buffer_float is required for label/edge placement but is unavailable in this WebGL2 context.");this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.channels=t.channels,this.capacity=this.roundUpToPowerOfTwo((e=t.initialCapacity)!==null&&e!==void 0?e:Oh);var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.create()}return Se(r,[{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"computeDimensions",value:function(t){var e=Math.min(t,this.maxTextureSize),a=Math.ceil(t/e);return{width:e,height:a}}},{key:"create",value:function(){var t=this.gl,e=this.channels===1?t.R32F:t.RGBA32F,a=this.channels===1?t.RED:t.RGBA;if(this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,e,this.textureWidth,this.textureHeight,0,a,t.FLOAT,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),this.framebuffer=t.createFramebuffer(),t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,this.texture,0),t.checkFramebufferStatus(t.FRAMEBUFFER)!==t.FRAMEBUFFER_COMPLETE)throw new Error("sigma: float framebuffer for frame-pass placement is incomplete.");t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindTexture(t.TEXTURE_2D,null)}},{key:"ensureCapacity",value:function(t){if(!(t<=this.capacity)){var e=this.gl;this.capacity=this.roundUpToPowerOfTwo(Math.ceil(t*Uh));var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.texture&&e.deleteTexture(this.texture),this.framebuffer&&e.deleteFramebuffer(this.framebuffer),this.create()}}},{key:"bindAsRenderTarget",value:function(){var t=this.gl;t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.viewport(0,0,this.textureWidth,this.textureHeight)}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"restore",value:function(){this.gl.getExtension("EXT_color_buffer_float"),this.create()}},{key:"kill",value:function(){var t=this.gl;this.texture&&(t.deleteTexture(this.texture),this.texture=null),this.framebuffer&&(t.deleteFramebuffer(this.framebuffer),this.framebuffer=null)}}])})(),jh=(function(r){function n(t,e){return Te(this,n),Xe(this,n,[t,2,e])}return Ye(n,r),Se(n,[{key:"updateEdge",value:function(e,a,i,s,o,l){var u=arguments.length>6&&arguments[6]!==void 0?arguments[6]:0,d=arguments.length>7&&arguments[7]!==void 0?arguments[7]:0,c=arguments.length>8&&arguments[8]!==void 0?arguments[8]:0,h=this.indexMap.get(e);if(h===void 0)throw new Error('Edge "'.concat(e,'" not allocated in EdgeDataTexture'));var g=h*this.TEXELS_PER_ITEM*4;this.data[g+0]=a,this.data[g+1]=i,this.data[g+2]=s,this.data[g+3]=0,this.data[g+4]=o,this.data[g+5]=l,this.data[g+6]=u,this.data[g+7]=(d&15)<<4|c&15,this.markDirty(h)}}])})(Ua);function Hh(r,n){if(r==null)return{};var t={};for(var e in r)if({}.hasOwnProperty.call(r,e)){if(n.indexOf(e)!==-1)continue;t[e]=r[e]}return t}function Hi(r,n){if(r==null)return{};var t,e,a=Hh(r,n);if(Object.getOwnPropertySymbols){var i=Object.getOwnPropertySymbols(r);for(e=0;e<i.length;e++)t=i[e],n.indexOf(t)===-1&&{}.propertyIsEnumerable.call(r,t)&&(a[t]=r[t])}return a}var $h=["factor"],Vh=["factor"],$i=1.5,Br={x:.5,y:.5,angle:0,ratio:1},Vi=(function(r){function n(){var t;Te(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Xe(this,n,[].concat(a)),F(t,"minRatio",null),F(t,"maxRatio",null),F(t,"enabled",!0),F(t,"enabledZooming",!0),F(t,"enabledPanning",!0),F(t,"enabledRotation",!0),F(t,"constrainState",null),F(t,"state",K({},Br)),F(t,"previousState",K({},Br)),F(t,"nextFrame",null),F(t,"currentAnimationFrom",null),F(t,"currentAnimationTo",null),F(t,"animationCallback",null),t}return Ye(n,r),Se(n,[{key:"x",get:function(){return this.state.x}},{key:"y",get:function(){return this.state.y}},{key:"angle",get:function(){return this.state.angle}},{key:"ratio",get:function(){return this.state.ratio}},{key:"getState",value:function(){return K({},this.state)}},{key:"getPreviousState",value:function(){return K({},this.previousState)}},{key:"getBoundedRatio",value:function(e){var a=e;return typeof this.minRatio=="number"&&(a=Math.max(a,this.minRatio)),typeof this.maxRatio=="number"&&(a=Math.min(a,this.maxRatio)),a}},{key:"validateState",value:function(e){var a=this.getState();return this.enabledPanning&&typeof e.x=="number"&&(a.x=e.x),this.enabledPanning&&typeof e.y=="number"&&(a.y=e.y),this.enabledZooming&&typeof e.ratio=="number"&&(a.ratio=this.getBoundedRatio(e.ratio)),this.enabledRotation&&typeof e.angle=="number"&&(a.angle=e.angle),this.constrainState?this.constrainState(a):a}},{key:"isAnimating",value:function(){return this.nextFrame!==null}},{key:"setState",value:function(e){if(!this.enabled)return this;var a=this.validateState(e);return Ld(this.state,a)?this:(this.previousState=this.state,this.state=a,this.emit("updated",this.getState()),this)}},{key:"updateState",value:function(e){return this.setState(e(this.getState())),this}},{key:"animate",value:function(e,a){var i=this;return this.enabled?new Promise(function(s){return i.runAnimation(e,K(K({},Fd),a),s)}):Promise.resolve()}},{key:"cancelAnimation",value:function(){return this.nextFrame!==null&&(cancelAnimationFrame(this.nextFrame),this.nextFrame=null),this.resolveAnimation(),this.emitAnimationEnd(!1),this}},{key:"zoomIn",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?$i:a,s=Hi(e,$h);return this.animate({ratio:this.ratio/i},s)}},{key:"zoomOut",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?$i:a,s=Hi(e,Vh);return this.animate({ratio:this.ratio*i},s)}},{key:"reset",value:function(e){return this.animate(Br,e)}},{key:"runAnimation",value:function(e,a,i){var s=this,o=ss(a.easing),l=Date.now(),u=this.getState(),d=this.validateState(e),c=function(){if(!s.enabled){s.cancelAnimation();return}var g=a.duration>0?(Date.now()-l)/a.duration:1;if(g>=1){s.nextFrame=null,s.setState(d),s.resolveAnimation(),s.emitAnimationEnd(!0);return}var v=o(g);s.setState({x:u.x+(d.x-u.x)*v,y:u.y+(d.y-u.y)*v,angle:u.angle+(d.angle-u.angle)*v,ratio:u.ratio+(d.ratio-u.ratio)*v}),s.nextFrame=requestAnimationFrame(c)};this.cancelAnimation(),this.currentAnimationFrom=u,this.currentAnimationTo=d,this.animationCallback=i,this.emit("animationStart",{from:u,to:d}),c()}},{key:"resolveAnimation",value:function(){var e=this.animationCallback;this.animationCallback=null,e&&e()}},{key:"emitAnimationEnd",value:function(e){var a=this.currentAnimationFrom,i=this.currentAnimationTo;!a||!i||(this.currentAnimationFrom=null,this.currentAnimationTo=null,this.emit("animationEnd",{from:a,to:i,completed:e}))}}],[{key:"from",value:function(e){var a=new n;return a.setState(e)}}])})(Na);function ot(r,n){var t=n.getBoundingClientRect();return{x:r.clientX-t.left,y:r.clientY-t.top}}function bt(r,n){var t=K(K({},ot(r,n)),{},{sigmaDefaultPrevented:!1,preventSigmaDefault:function(){t.sigmaDefaultPrevented=!0},original:r});return t}function Mt(r){var n="x"in r?r:K(K({},r.touches[0]||r.previousTouches[0]),{},{original:r.original,sigmaDefaultPrevented:r.sigmaDefaultPrevented,preventSigmaDefault:function(){r.sigmaDefaultPrevented=!0,n.sigmaDefaultPrevented=!0}});return n}function qh(r,n){var t=bt(r,n);return t.delta=Ms(r),t}var Xh=2;function or(r){for(var n=[],t=0,e=Math.min(r.length,Xh);t<e;t++)n.push(r[t]);return n}function Sn(r,n,t){var e={touches:or(r.touches).map(function(a){return ot(a,t)}),previousTouches:n.map(function(a){return ot(a,t)}),sigmaDefaultPrevented:!1,preventSigmaDefault:function(){e.sigmaDefaultPrevented=!0},original:r};return e}function Ms(r){if(typeof r.deltaY<"u")return r.deltaY*-3/360;if(typeof r.detail<"u")return r.detail/-9;throw new Error("Captor: could not extract delta from event.")}var Ws=(function(r){function n(t,e){var a;return Te(this,n),a=Xe(this,n),a.container=t,a.renderer=e,a}return Ye(n,r),Se(n)})(Na),Yh=["doubleClickTimeout","doubleClickZoomingDuration","doubleClickZoomingRatio","dragTimeout","draggedEventsTolerance","enableCameraMouseRotation","gestureTarget","inertiaDuration","inertiaRatio","zoomDuration","zoomingRatio"],Kh=Yh.reduce(function(r,n){return K(K({},r),{},F({},n,Ga[n]))},{});function En(r){return r instanceof PointerEvent&&r.pointerType==="touch"}var Zh=(function(r){function n(t,e){var a;return Te(this,n),a=Xe(this,n,[t,e]),F(a,"enabled",!0),F(a,"draggedEvents",0),F(a,"downStartTime",null),F(a,"lastMouseX",null),F(a,"lastMouseY",null),F(a,"isMouseDown",!1),F(a,"isMoving",!1),F(a,"isPanningStage",!1),F(a,"movingTimeout",null),F(a,"startCameraState",null),F(a,"clicks",0),F(a,"doubleClickTimeout",null),F(a,"isRightMouseDown",!1),F(a,"startRotationAngle",null),F(a,"startCameraAngle",null),F(a,"currentWheelDirection",0),F(a,"lastWheelAnimationId",0),F(a,"settings",Kh),a.handleRightClick=a.handleRightClick.bind(a),a.handleDown=a.handleDown.bind(a),a.handleUp=a.handleUp.bind(a),a.handleMove=a.handleMove.bind(a),a.handleWheel=a.handleWheel.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleEnter=a.handleEnter.bind(a),t.addEventListener("contextmenu",a.handleRightClick,{capture:!1}),t.addEventListener("pointerdown",a.handleDown,{capture:!1}),t.addEventListener("wheel",a.handleWheel,{capture:!1,passive:!1}),t.addEventListener("pointerleave",a.handleLeave,{capture:!1}),t.addEventListener("pointerenter",a.handleEnter,{capture:!1}),document.addEventListener("pointermove",a.handleMove,{capture:!1}),document.addEventListener("pointerup",a.handleUp,{capture:!1}),a}return Ye(n,r),Se(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("contextmenu",this.handleRightClick),e.removeEventListener("pointerdown",this.handleDown),e.removeEventListener("wheel",this.handleWheel),e.removeEventListener("pointerleave",this.handleLeave),e.removeEventListener("pointerenter",this.handleEnter),document.removeEventListener("pointermove",this.handleMove),document.removeEventListener("pointerup",this.handleUp)}},{key:"handleClick",value:function(e){var a=this;if(this.enabled){if(this.clicks++,this.clicks===2)return this.clicks=0,typeof this.doubleClickTimeout=="number"&&(clearTimeout(this.doubleClickTimeout),this.doubleClickTimeout=null),this.handleDoubleClick(e);setTimeout(function(){a.clicks=0,a.doubleClickTimeout=null},this.settings.doubleClickTimeout),this.draggedEvents<this.settings.draggedEventsTolerance&&this.emit("click",bt(e,this.container))}}},{key:"handleRightClick",value:function(e){this.enabled&&(this.settings.enableCameraMouseRotation&&e.preventDefault(),this.emit("rightClick",bt(e,this.container)))}},{key:"handleDoubleClick",value:function(e){if(this.enabled){e.preventDefault(),e.stopPropagation();var a=bt(e,this.container);if(this.emit("doubleClick",a),!a.sigmaDefaultPrevented){var i=this.renderer.getCamera(),s=i.getBoundedRatio(i.getState().ratio/this.settings.doubleClickZoomingRatio);i.animate(this.renderer.getViewportZoomedState(ot(e,this.container),s),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}}},{key:"handleDown",value:function(e){if(!(!this.enabled||En(e))){if(e.button===0){this.startCameraState=this.renderer.getCamera().getState();var a=ot(e,this.container),i=a.x,s=a.y;this.lastMouseX=i,this.lastMouseY=s,this.draggedEvents=0,this.downStartTime=Date.now(),this.isMouseDown=!0}if(e.button===2&&this.settings.enableCameraMouseRotation){var o=ot(e,this.container),l=o.x,u=o.y,d=this.container.offsetWidth/2,c=this.container.offsetHeight/2;this.startRotationAngle=Math.atan2(u-c,l-d),this.startCameraAngle=this.renderer.getCamera().getState().angle,this.isRightMouseDown=!0}this.emit("mousedown",bt(e,this.container))}}},{key:"handleUp",value:function(e){var a=this;if(!(!this.enabled||En(e)||!this.isMouseDown&&!this.isRightMouseDown)){if(this.isRightMouseDown){this.isRightMouseDown=!1,this.startRotationAngle=null,this.startCameraAngle=null,this.emit("mouseup",bt(e,this.container));return}var i=this.renderer.getCamera();this.isMouseDown=!1,this.isPanningStage&&(this.isPanningStage=!1,this.renderer._setPanning(!1)),typeof this.movingTimeout=="number"&&(clearTimeout(this.movingTimeout),this.movingTimeout=null);var s=ot(e,this.container),o=s.x,l=s.y,u=i.getState(),d=i.getPreviousState();this.isMoving?i.animate({x:u.x+this.settings.inertiaRatio*(u.x-d.x),y:u.y+this.settings.inertiaRatio*(u.y-d.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"}):(this.lastMouseX!==o||this.lastMouseY!==l)&&i.setState({x:u.x,y:u.y}),this.isMoving=!1,setTimeout(function(){var c=a.draggedEvents>0;a.draggedEvents=0;var h=a.renderer.getSetting("hideEdgesOnMove")||a.renderer.getSetting("hideLabelsOnMove");c&&h&&a.renderer.refresh()},0),this.emit("mouseup",bt(e,this.container)),(e.target===this.container||e.composedPath()[0]===this.container)&&this.handleClick(e)}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||En(e))){var i=bt(e,this.container);if(this.emit("mousemovebody",i),(e.target===this.container||e.composedPath()[0]===this.container)&&this.emit("mousemove",i),this.isMouseDown&&this.draggedEvents++,!i.sigmaDefaultPrevented){if(this.isMouseDown){this.isMoving=!0,typeof this.movingTimeout=="number"&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.movingTimeout=null,a.isMoving=!1},this.settings.dragTimeout);var s=this.renderer.getCamera(),o=ot(e,this.container),l=o.x,u=o.y,d=this.renderer.viewportToFramedGraph({x:this.lastMouseX,y:this.lastMouseY}),c=this.renderer.viewportToFramedGraph({x:l,y:u}),h=d.x-c.x,g=d.y-c.y,v=s.getState(),_=v.x+h,b=v.y+g;this.isPanningStage||(this.isPanningStage=!0,this.renderer._setPanning(!0)),s.setState({x:_,y:b}),this.lastMouseX=l,this.lastMouseY=u,e.preventDefault(),e.stopPropagation()}if(this.isRightMouseDown){var f=ot(e,this.container),y=f.x,m=f.y,p=this.container.offsetWidth/2,x=this.container.offsetHeight/2,T=Math.atan2(m-x,y-p),E=T-this.startRotationAngle,A=this.renderer.getCamera();A.setState({angle:this.startCameraAngle+E}),e.preventDefault(),e.stopPropagation()}}}}},{key:"handleLeave",value:function(e){En(e)||this.emit("mouseleave",bt(e,this.container))}},{key:"handleEnter",value:function(e){En(e)||this.emit("mouseenter",bt(e,this.container))}},{key:"handleWheel",value:function(e){var a=this,i=this.renderer.getCamera();if(!(!this.enabled||!i.enabledZooming)){var s=qh(e,this.container);if(this.emit("wheel",s),!s.sigmaDefaultPrevented){var o=this.settings.gestureTarget;if(o!=="page"){if(o==="shared"&&!e.ctrlKey&&!e.metaKey){this.renderer._showGestureHint("wheel");return}var l=Ms(e);if(l){e.preventDefault(),e.stopPropagation();var u=i.getState().ratio,d=l>0?1/this.settings.zoomingRatio:this.settings.zoomingRatio,c=i.getBoundedRatio(u*d),h=l>0?1:-1,g=Date.now();if(u!==c&&!(this.currentWheelDirection===h&&this.lastWheelTriggerTime&&g-this.lastWheelTriggerTime<this.settings.zoomDuration/5)){var v=++this.lastWheelAnimationId;i.animate(this.renderer.getViewportZoomedState(ot(e,this.container),c),{easing:"quadraticOut",duration:this.settings.zoomDuration}).then(function(){a.lastWheelAnimationId===v&&(a.currentWheelDirection=0)}),this.currentWheelDirection=h,this.lastWheelTriggerTime=g}}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(Ws),Qh=["dragTimeout","gestureTarget","inertiaDuration","inertiaRatio","doubleClickTimeout","doubleClickZoomingRatio","doubleClickZoomingDuration","tapMoveTolerance"],Jh=Qh.reduce(function(r,n){return K(K({},r),{},F({},n,Ga[n]))},{}),ef=(function(r){function n(t,e){var a;return Te(this,n),a=Xe(this,n,[t,e]),F(a,"enabled",!0),F(a,"isMoving",!1),F(a,"hasMoved",!1),F(a,"isPanningStage",!1),F(a,"isZoomingStage",!1),F(a,"touchMode",0),F(a,"startTouchesPositions",[]),F(a,"lastTouches",[]),F(a,"lastTap",null),F(a,"settings",Jh),a.handleStart=a.handleStart.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleMove=a.handleMove.bind(a),t.addEventListener("touchstart",a.handleStart,{capture:!1}),t.addEventListener("touchcancel",a.handleLeave,{capture:!1}),document.addEventListener("touchend",a.handleLeave,{capture:!1,passive:!1}),document.addEventListener("touchmove",a.handleMove,{capture:!1,passive:!1}),a}return Ye(n,r),Se(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("touchstart",this.handleStart),e.removeEventListener("touchcancel",this.handleLeave),document.removeEventListener("touchend",this.handleLeave),document.removeEventListener("touchmove",this.handleMove)}},{key:"getDimensions",value:function(){return{width:this.container.offsetWidth,height:this.container.offsetHeight}}},{key:"doesCapture",value:function(e){var a=this.settings.gestureTarget;return a==="graph"?!0:a==="page"?!1:e>=2}},{key:"syncStageFlags",value:function(){var e=this.touchMode===1&&this.hasMoved,a=this.touchMode===2;e!==this.isPanningStage&&(this.isPanningStage=e,this.renderer._setPanning(e)),a!==this.isZoomingStage&&(this.isZoomingStage=a,this.renderer._setZooming(a))}},{key:"handleStart",value:function(e){var a=this;if(this.enabled){var i=or(e.touches);if(this.touchMode=i.length,this.startCameraState=this.renderer.getCamera().getState(),this.startTouchesPositions=i.map(function(g){return ot(g,a.container)}),this.touchMode===2){var s=ze(this.startTouchesPositions,2),o=s[0],l=o.x,u=o.y,d=s[1],c=d.x,h=d.y;this.startTouchesAngle=Math.atan2(h-u,c-l),this.startTouchesDistance=Math.sqrt(Math.pow(c-l,2)+Math.pow(h-u,2))}this.syncStageFlags(),this.emit("touchdown",Sn(e,this.lastTouches,this.container)),this.lastTouches=i,this.lastTouchesPositions=this.startTouchesPositions,e.cancelable&&(this.doesCapture(e.touches.length)||this.renderer._hasNodeDrag())&&e.preventDefault()}}},{key:"handleLeave",value:function(e){if(!(!this.enabled||!this.startTouchesPositions.length)){switch(e.cancelable&&this.doesCapture(this.touchMode)&&e.preventDefault(),this.movingTimeout&&(this.isMoving=!1,clearTimeout(this.movingTimeout)),this.touchMode){case 2:if(e.touches.length===1){this.handleStart(e);break}case 1:if(this.isMoving){var a=this.renderer.getCamera(),i=a.getState(),s=a.getPreviousState();a.animate({x:i.x+this.settings.inertiaRatio*(i.x-s.x),y:i.y+this.settings.inertiaRatio*(i.y-s.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"})}this.hasMoved=!1,this.isMoving=!1,this.touchMode=0;break}if(this.syncStageFlags(),this.emit("touchup",Sn(e,this.lastTouches,this.container)),!e.touches.length){var o=ot(this.lastTouches[0],this.container),l=this.startTouchesPositions[0],u=Math.pow(o.x-l.x,2)+Math.pow(o.y-l.y,2);if(!e.touches.length&&u<Math.pow(this.settings.tapMoveTolerance,2))if(this.lastTap&&Date.now()-this.lastTap.time<this.settings.doubleClickTimeout){var d=Sn(e,this.lastTouches,this.container);if(this.emit("doubletap",d),this.lastTap=null,!d.sigmaDefaultPrevented&&this.settings.gestureTarget!=="page"){var c=this.renderer.getCamera(),h=c.getBoundedRatio(c.getState().ratio/this.settings.doubleClickZoomingRatio);c.animate(this.renderer.getViewportZoomedState(o,h),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}else{var g=Sn(e,this.lastTouches,this.container);this.emit("tap",g),this.lastTap={time:Date.now(),position:g.touches[0]||g.previousTouches[0]}}}this.lastTouches=or(e.touches),this.startTouchesPositions=[]}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||!this.startTouchesPositions.length)){var i=this.doesCapture(e.touches.length);i&&e.preventDefault();var s=or(e.touches),o=s.map(function(j){return ot(j,a.container)}),l=this.lastTouches;this.lastTouches=s,this.lastTouchesPositions=o;var u=Sn(e,l,this.container);if(this.emit("touchmove",u),!u.sigmaDefaultPrevented&&(this.hasMoved||(this.hasMoved=o.some(function(j,U){var q=a.startTouchesPositions[U];return q&&(j.x!==q.x||j.y!==q.y)})),!!this.hasMoved)){if(!i){this.settings.gestureTarget==="shared"&&this.renderer._showGestureHint("touch");return}this.isMoving=!0,this.syncStageFlags(),this.movingTimeout&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.isMoving=!1},this.settings.dragTimeout);var d=this.renderer.getCamera(),c=this.startCameraState,h=this.renderer.getSetting("stagePadding");switch(this.touchMode){case 1:{var g=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0]),v=g.x,_=g.y,b=this.renderer.viewportToFramedGraph(o[0]),f=b.x,y=b.y;d.setState({x:c.x+v-f,y:c.y+_-y});break}case 2:{var m={x:.5,y:.5,angle:0,ratio:1},p=o[0],x=p.x,T=p.y,E=o[1],A=E.x,C=E.y,R=Math.atan2(C-T,A-x)-this.startTouchesAngle,z=Math.hypot(C-T,A-x)/this.startTouchesDistance,k=d.getBoundedRatio(c.ratio/z);m.ratio=k,m.angle=c.angle+R;var S=this.getDimensions(),N=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0],{cameraState:c}),M=Math.min(S.width,S.height)-2*h,I=M/S.width,w=M/S.height,P=k/M,L=x-M/2/I,W=T-M/2/w,H=Zo({x:L,y:W},m.angle);L=H.x,W=H.y,m.x=N.x-L*P,m.y=N.y+W*P,d.setState(m);break}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(Ws),tf=(function(){function r(n,t,e,a){Te(this,r),F(this,"pendingNode",null),F(this,"session",null),this.graph=n,this.viewportToGraph=t,this.setNodesState=e,this.emit=a}return Se(r,[{key:"start",value:function(t,e,a,i,s){var o=a(t),l=!1;if(this.emit("nodeDragStart",{node:t,allDraggedNodes:o,event:e,preventSigmaDefault:function(){l=!0}}),l)return!1;var u=new Map,d=$(o),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;u.set(h,{x:this.graph.getNodeAttribute(h,i),y:this.graph.getNodeAttribute(h,s)})}}catch(g){d.e(g)}finally{d.f()}return this.session={node:t,allNodes:o,startPosition:this.viewportToGraph(e),startNodePositions:u,xAttr:i,yAttr:s},this.setNodesState(o,{isDragged:!0}),!0}},{key:"applyMove",value:function(t,e){var a=this.session,i=a.allNodes,s=a.startNodePositions,o=a.startPosition,l=a.xAttr,u=a.yAttr,d=this.viewportToGraph(t),c={x:d.x-o.x,y:d.y-o.y},h=$(i),g;try{for(h.s();!(g=h.n()).done;){var v=g.value,_=s.get(v);if(!(!_||!this.graph.hasNode(v))){var b={x:_.x+c.x,y:_.y+c.y};e?this.graph.mergeNodeAttributes(v,e(b,v)):(this.graph.setNodeAttribute(v,l,b.x),this.graph.setNodeAttribute(v,u,b.y))}}}catch(f){h.e(f)}finally{h.f()}}},{key:"end",value:function(){if(this.pendingNode=null,!this.session)return null;var t=this.session,e=t.node,a=t.allNodes;return this.setNodesState(a,{isDragged:!1}),this.session=null,{node:e,allNodes:a}}},{key:"removeNode",value:function(t){t===this.pendingNode&&(this.pendingNode=null),this.session&&(this.session.node===t?(this.setNodesState(this.session.allNodes,{isDragged:!1}),this.session=null):this.session.allNodes.includes(t)&&(this.session.allNodes=this.session.allNodes.filter(function(e){return e!==t}),this.session.startNodePositions.delete(t)))}},{key:"clear",value:function(){this.pendingNode=null,this.session=null}}])})();function qi(r,n){return r<n?"".concat(r,"\0").concat(n):"".concat(n,"\0").concat(r)}var nf=(function(){function r(n,t){Te(this,r),F(this,"groups",new Map),F(this,"edgeToGroupKey",new Map),this.graph=n,this.onGroupChanged=t}return Se(r,[{key:"getGroupKey",value:function(t){return qi(this.graph.source(t),this.graph.target(t))}},{key:"sortGroup",value:function(t,e){var a=this,i=e.split("\0")[0];t.sort(function(s,o){var l=a.graph.source(s)===i||!a.graph.isDirected(s)?0:1,u=a.graph.source(o)===i||!a.graph.isDirected(o)?0:1;return l-u})}},{key:"register",value:function(t){var e=this.getGroupKey(t),a=this.groups.get(e);a||(a=[],this.groups.set(e,a)),a.includes(t)||a.push(t),this.edgeToGroupKey.set(t,e),a.length>1&&this.sortGroup(a,e),this.onGroupChanged(a,a.length)}},{key:"unregister",value:function(t){var e=this.edgeToGroupKey.get(t);if(e){this.edgeToGroupKey.delete(t);var a=this.groups.get(e);if(a){var i=a.indexOf(t);i!==-1&&a.splice(i,1),a.length===0?this.groups.delete(e):this.onGroupChanged(a,a.length)}}}},{key:"getGroup",value:function(t){var e,a=this.edgeToGroupKey.get(t);return a?(e=this.groups.get(a))!==null&&e!==void 0?e:[]:[]}},{key:"getSiblings",value:function(t){return this.getGroup(t).filter(function(e){return e!==t})}},{key:"rebuild",value:function(){var t=this;this.groups.clear(),this.edgeToGroupKey.clear(),this.graph.forEachEdge(function(l,u,d,c){var h=qi(d,c),g=t.groups.get(h);g||(g=[],t.groups.set(h,g)),g.push(l),t.edgeToGroupKey.set(l,h)});var e=$(this.groups),a;try{for(e.s();!(a=e.n()).done;){var i=ze(a.value,2),s=i[0],o=i[1];o.length>1&&this.sortGroup(o,s),this.onGroupChanged(o,o.length)}}catch(l){e.e(l)}finally{e.f()}}},{key:"clear",value:function(){this.groups.clear(),this.edgeToGroupKey.clear()}}])})();function Xi(r,n){var t;if(r===!1||r==="extend"||r==="separate")return r;var e=r[n];return e!==void 0?e:(t=r.default)!==null&&t!==void 0?t:!1}function Yi(r){return r===!1?!1:r==="extend"||r==="separate"?!0:Object.values(r).some(function(n){return n==="extend"||n==="separate"})}function Ki(r){return r==="separate"?!0:r===!1||r==="extend"?!1:r.default==="separate"?!0:Object.values(r).includes("separate")}var tt={node:{parent:null,eventSuffix:"Node",payloadKey:"node",isEnabled:function(){return!0},writesPickingThisFrame:function(){return!0},setHover:function(n,t,e){return n.setNodeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.cursor},isHitValid:function(n,t){var e;return((e=n.nodeDataCache[t])===null||e===void 0?void 0:e.visibility)!=="hidden"}},edge:{parent:null,eventSuffix:"Edge",payloadKey:"edge",isEnabled:function(n){return!!n.settings.enableEdgeEvents},writesPickingThisFrame:function(n){return!!n.settings.enableEdgeEvents},setHover:function(n,t,e){return n.setEdgeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.cursor}},nodeLabel:{parent:"node",eventSuffix:"NodeLabel",payloadKey:"node",isEnabled:function(n){return Ki(n.settings.nodeLabelEvents)},writesPickingThisFrame:function(n){return Yi(n.settings.nodeLabelEvents)},setHover:function(n,t,e){return n.setNodeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=Xi(e.settings.nodeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"node",key:n.key}:n}},edgeLabel:{parent:"edge",eventSuffix:"EdgeLabel",payloadKey:"edge",isEnabled:function(n){return Ki(n.settings.edgeLabelEvents)},writesPickingThisFrame:function(n){return Yi(n.settings.edgeLabelEvents)},setHover:function(n,t,e){return n.setEdgeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=Xi(e.settings.edgeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"edge",key:n.key}:n}}},$t=["node","edge","nodeLabel","edgeLabel"];function rf(){return{lookup:[null],idsByKind:{node:new Map,edge:new Map,nodeLabel:new Map,edgeLabel:new Map},nextId:1}}function jt(r,n,t){var e;return(e=r.idsByKind[n].get(t))!==null&&e!==void 0?e:0}function Qn(r,n){var t=$($t),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(a===n||tt[a].parent===n){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(h){i.e(h)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(h){t.e(h)}finally{t.f()}var l=1,u=$($t),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(c===n)break;l+=r.idsByKind[c].size}}catch(h){u.e(h)}finally{u.f()}r.nextId=l}function Zi(r,n,t){var e=r.nextId++;return r.idsByKind[n].set(t,e),r.lookup[e]={kind:n,key:t},e}function Qi(r,n,t){for(var e=0,a=sr(n);e<a.length;e++){var i=a[e],s=r.idsByKind[i].get(t);s!==void 0&&(r.lookup[s]=null,r.idsByKind[i].delete(t))}}function af(r,n){var t=$($t),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(tt[a].parent!==null){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(x){i.e(x)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(x){t.e(x)}finally{t.f()}r.nextId=1;var l=$($t),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;if(tt[d].parent===null){var c=$(r.idsByKind[d].values()),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;g>=r.nextId&&(r.nextId=g+1)}}catch(x){c.e(x)}finally{c.f()}}}}catch(x){l.e(x)}finally{l.f()}var v=$($t),_;try{for(v.s();!(_=v.n()).done;){var b=_.value,f=tt[b];if(!(f.parent===null||!f.isEnabled(n))){var y=$(r.idsByKind[f.parent].keys()),m;try{for(y.s();!(m=y.n()).done;){var p=m.value;r.idsByKind[b].set(p,r.nextId),r.lookup[r.nextId]={kind:b,key:p},r.nextId++}}catch(x){y.e(x)}finally{y.f()}}}}catch(x){v.e(x)}finally{v.f()}}function of(r,n){var t=$($t),e;try{for(t.s();!(e=t.n()).done;){var a=e.value,i=r[a],s=n[a];if(i!==s){if(i.size!==s.size)return!1;var o=$(i),l;try{for(o.s();!(l=o.n()).done;){var u=ze(l.value,2),d=u[0],c=u[1];if(s.get(d)!==c)return!1}}catch(h){o.e(h)}finally{o.f()}}}}catch(h){t.e(h)}finally{t.f()}return!0}function Ji(r,n,t){tt[n.kind].setHover(r,n.key,t)}function sf(r,n){return tt[n.kind].getCursor(r,n.key)}function kn(r,n){return"".concat(n).concat(tt[r].eventSuffix)}function Ln(r,n){return K(K({},n),{},F({},tt[r.kind].payloadKey,r.key))}function lf(r,n,t){var e=tt[n.kind].resolveForVerb;return e?e(n,t,r):n}function uf(r,n){var t=tt[n.kind].isHitValid;return t?t(r,n.key):!0}function sr(r){return $t.filter(function(n){return n===r||tt[n].parent===r})}function Bs(r,n,t){return n&&(n=lf(r,n,t)),n&&!uf(r,n)&&(n=null),n}function Or(r,n,t){var e=t==="wheel"?r.stateManager.hovered:r.getHitAtPosition(n);return Bs(r,e,t)}function df(r,n){return!r||!n?r===n:r.kind===n.kind&&r.key===n.key}function Os(r,n,t){var e={event:t,preventSigmaDefault:function(){return t.preventSigmaDefault()}},a=r.dragManager.session,i=a?{kind:"node",key:a.node}:Bs(r,n,"enter"),s=r.stateManager,o=s.hovered;df(o,i)||(o&&(Ji(r,o,!1),r.emit(kn(o.kind,"leave"),Ln(o,e))),s.setHovered(i),i&&(Ji(r,i,!0),r.emit(kn(i.kind,"enter"),Ln(i,e))),r.updateContainerCursor())}function cf(r,n,t,e){e.handleResize=function(){return r.scheduleRefresh()},window.addEventListener("resize",e.handleResize),e.handleMove=function(i){r.hoverResolver.pointerMoved(Mt(i))},e.handleMoveBody=function(i){var s=Mt(i),o=r.dragManager;if(o.pendingNode&&!o.session){var l=r.nodeStyleAnalysis,u=l.xAttribute,d=l.yAttribute,c=r.settings;o.start(o.pendingNode,s,c.getDraggedNodes,u||"x",d||"y"),o.pendingNode=null}o.session&&(o.applyMove(s,r.settings.dragPositionToAttributes),r.emit("nodeDrag",{node:o.session.node,allDraggedNodes:o.session.allNodes,event:s}),s.preventSigmaDefault()),r.emit("moveBody",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})},e.handleLeave=function(i){var s=Mt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}};r.hoverResolver.pointerLeft(),Os(r,null,s),r.emit("leaveStage",o)},e.handleEnter=function(i){var s=Mt(i);r.emit("enterStage",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})};var a=function(s){return function(o){var l=Mt(o),u={event:l,preventSigmaDefault:function(){return l.preventSigmaDefault()}},d=Or(r,l,s);if(d){r.emit(kn(d.kind,s),Ln(d,u));return}r.emit("".concat(s,"Stage"),u)}};e.handleClick=a("click"),e.handleRightClick=a("rightClick"),e.handleDoubleClick=a("doubleClick"),e.handleWheel=a("wheel"),e.handleDown=function(i){var s=Mt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=Or(r,s,"down");if(l){l.kind==="node"&&r.settings.enableNodeDrag&&(r.dragManager.pendingNode=l.key),r.emit(kn(l.kind,"down"),Ln(l,o));return}r.emit("downStage",o)},e.handleUp=function(i){var s=Mt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=r.dragManager.end();l&&r.emit("nodeDragEnd",K({node:l.node,allDraggedNodes:l.allNodes},o));var u=Or(r,s,"up");if(u){r.emit(kn(u.kind,"up"),Ln(u,o));return}r.emit("upStage",o)},n.on("mousemove",e.handleMove),n.on("mousemovebody",e.handleMoveBody),n.on("click",e.handleClick),n.on("rightClick",e.handleRightClick),n.on("doubleClick",e.handleDoubleClick),n.on("wheel",e.handleWheel),n.on("mousedown",e.handleDown),n.on("mouseup",e.handleUp),n.on("mouseleave",e.handleLeave),n.on("mouseenter",e.handleEnter),t.on("touchdown",e.handleDown),t.on("touchdown",e.handleMove),t.on("touchup",e.handleUp),t.on("touchmove",e.handleMove),t.on("tap",e.handleClick),t.on("doubletap",e.handleDoubleClick),t.on("touchmove",e.handleMoveBody)}function hf(r,n){var t=r.graph,e=new Set(["x","y","zIndex","type"]);n.eachNodeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=!s||s.some(function(l){return e.has(l)});r.refresh({partialGraph:{nodes:t.nodes()},skipIndexation:!o,schedule:!0})},n.eachEdgeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=s&&["zIndex","type"].some(function(l){return s?.includes(l)});r.refresh({partialGraph:{edges:t.edges()},skipIndexation:!o,schedule:!0})},n.addNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.updateNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.dropNodeGraphUpdate=function(a){r.removeNode(a.key),r.scheduleProcess()},n.addEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]),r.edgeGroups.register(i);var s=r.edgeGroups.getSiblings(i);r.refresh({partialGraph:{edges:[i].concat(oe(s))},schedule:!0})},n.updateEdgeGraphUpdate=function(a){r.refresh({partialGraph:{edges:[a.key]},skipIndexation:!1,schedule:!0})},n.dropEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]);var s=r.edgeGroups.getSiblings(i);r.edgeGroups.unregister(i),r.removeEdge(i);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;r.addEdge(u)}}catch(d){o.e(d)}finally{o.f()}r.scheduleProcess()},n.clearEdgesGraphUpdate=function(){r.clearEdgeState(),r.clearEdgeIndices(),r.refresh({schedule:!0})},n.clearGraphUpdate=function(){r.clearEdgeState(),r.clearNodeState(),r.clearEdgeIndices(),r.clearNodeIndices(),r.refresh({schedule:!0})},t.on("nodeAdded",n.addNodeGraphUpdate),t.on("nodeDropped",n.dropNodeGraphUpdate),t.on("nodeAttributesUpdated",n.updateNodeGraphUpdate),t.on("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),t.on("edgeAdded",n.addEdgeGraphUpdate),t.on("edgeDropped",n.dropEdgeGraphUpdate),t.on("edgeAttributesUpdated",n.updateEdgeGraphUpdate),t.on("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),t.on("edgesCleared",n.clearEdgesGraphUpdate),t.on("cleared",n.clearGraphUpdate)}function ff(r,n){r.removeListener("nodeAdded",n.addNodeGraphUpdate),r.removeListener("nodeDropped",n.dropNodeGraphUpdate),r.removeListener("nodeAttributesUpdated",n.updateNodeGraphUpdate),r.removeListener("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),r.removeListener("edgeAdded",n.addEdgeGraphUpdate),r.removeListener("edgeDropped",n.dropEdgeGraphUpdate),r.removeListener("edgeAttributesUpdated",n.updateEdgeGraphUpdate),r.removeListener("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),r.removeListener("edgesCleared",n.clearEdgesGraphUpdate),r.removeListener("cleared",n.clearGraphUpdate)}var gf={x:.5,y:.5,angle:0,ratio:1},pf=8,vf=.001;function mf(r){var n=r.coords,t=r.nodeData,e=r.dimensions,a=r.stagePadding,i=r.zoomToSizeRatioFunction,s=r.itemSizesReference,o=r.fitLabels,l=r.nodeLabelBox,u=Object.keys(n);if(!u.length)return r.extent;for(var d=i(1)||1,c=s==="positions",h=e.width,g=e.height,v=r.extent,_=0;_<pf;_++){for(var b=ha(v),f={width:v.x[1]-v.x[0]||1,height:v.y[1]-v.y[0]||1},y=Ot(gf,e,f,a),m=eo(y,b({x:0,y:0}),h,g),p=eo(y,b({x:1,y:0}),h,g),x=Math.hypot(p.x-m.x,p.y-m.y)||1,T=1/0,E=-1/0,A=1/0,C=-1/0,R=0,z=u.length;R<z;R++){var k=u[R],S=t[k],N=S.size/d*(c?x:1),M=-N,I=N,w=-N,P=N;if(o){var L=l(S,N);L&&(L.minX<M&&(M=L.minX),L.maxX>I&&(I=L.maxX),L.minY<w&&(w=L.minY),L.maxY>P&&(P=L.maxY))}var W=n[k],H=W.x,j=W.y;T=Math.min(T,H+M/x),E=Math.max(E,H+I/x),A=Math.min(A,j-P/x),C=Math.max(C,j-w/x)}var U={x:[T,E],y:[A,C]},q=Math.max(U.x[1]-U.x[0],U.y[1]-U.y[0])||1,Z=Math.max(Math.abs(U.x[0]-v.x[0]),Math.abs(U.x[1]-v.x[1]),Math.abs(U.y[0]-v.y[0]),Math.abs(U.y[1]-v.y[1]));if(v=U,Z/q<vf)break}return v}function eo(r,n,t,e){var a=Pn(r,n);return{x:(1+a.x)*t/2,y:(1-a.y)*e/2}}var bf=typeof navigator<"u"&&/Mac|iP(hone|ad|od)/.test(navigator.platform),yf=1500,xf=`.sigma-gesture-hint {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 1em;
  background: #00000066;
  color: #ffffff;
  font-size: 1em;
  pointer-events: none;
  transition: opacity 0.1s;
}`;function to(r){var n,t,e=In("style");e.textContent=r,document.head.appendChild(e);var a=((n=(t=e.sheet)===null||t===void 0?void 0:t.cssRules.length)!==null&&n!==void 0?n:0)>0;return e.remove(),a}var Wt=null;function _f(){return Wt===null&&(Wt=xf,to("@scope {}")&&(Wt=`@scope {
`.concat(Wt,`
}`)),to("@layer sigma-gesture-hint {}")&&(Wt=`@layer sigma-gesture-hint {
`.concat(Wt,`
}`))),Wt}var Tf=(function(){function r(n){Te(this,r),F(this,"hideTimeout",null),this.styleElement=In("style"),this.styleElement.textContent=_f(),n.appendChild(this.styleElement),this.element=In("div",{opacity:"0"},{class:"sigma-gesture-hint"}),n.appendChild(this.element)}return Se(r,[{key:"show",value:function(t,e){var a=this,i=t==="touch"?e.sharedGestureTouchMessage:bf?e.sharedGestureAppleWheelMessage:e.sharedGestureWheelMessage;i&&(this.element.textContent=i,this.element.style.opacity="1",typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.hideTimeout=window.setTimeout(function(){a.hideTimeout=null,a.element.style.opacity="0"},yf))}},{key:"kill",value:function(){typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.styleElement.remove(),this.element.remove()}}])})(),Sf=(function(){function r(n){Te(this,r),F(this,"readBuffer",null),F(this,"fence",null),F(this,"result",new Uint8Array(4)),F(this,"generation",0),F(this,"readGeneration",0),F(this,"lastEvent",null),F(this,"active",!1),F(this,"dirty",!1),F(this,"rafId",null),F(this,"killed",!1),this.options=n}return Se(r,[{key:"pointerMoved",value:function(t){this.lastEvent=t,this.active=!0,!this.options.isRenderPending()&&this.request()}},{key:"pointerLeft",value:function(){this.active=!1,this.dirty=!1}},{key:"frameRendered",value:function(){this.request()}},{key:"invalidate",value:function(){this.generation++}},{key:"request",value:function(){if(!(this.killed||!this.active||!this.lastEvent)){if(this.fence){this.dirty=!0;return}this.startRead()}}},{key:"startRead",value:function(){var t=this.options,e=t.gl,a=t.getFrameBuffer,i=t.getPixelRatio,s=t.getDownSizingRatio;this.readGeneration=this.generation;var o=this.lastEvent,l=Qo(e,o.x,o.y,i(),s()),u=ze(l,2),d=u[0],c=u[1];this.readBuffer||(this.readBuffer=e.createBuffer()),e.bindFramebuffer(e.FRAMEBUFFER,a()),e.bindBuffer(e.PIXEL_PACK_BUFFER,this.readBuffer),e.bufferData(e.PIXEL_PACK_BUFFER,4,e.STREAM_READ),e.readPixels(d,c,1,1,e.RGBA,e.UNSIGNED_BYTE,0),e.bindBuffer(e.PIXEL_PACK_BUFFER,null),e.bindFramebuffer(e.FRAMEBUFFER,null),this.fence=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0),e.flush(),this.schedulePoll(o)}},{key:"schedulePoll",value:function(t){var e=this;this.rafId=requestAnimationFrame(function(){e.rafId=null,e.poll(t)})}},{key:"poll",value:function(t){var e=this.options,a=e.gl,i=e.onIndex;if(!(this.killed||!this.fence)){var s=a.clientWaitSync(this.fence,0,0);if(s===a.TIMEOUT_EXPIRED){this.schedulePoll(t);return}if(a.deleteSync(this.fence),this.fence=null,s!==a.WAIT_FAILED&&this.readGeneration===this.generation){a.bindBuffer(a.PIXEL_PACK_BUFFER,this.readBuffer),a.getBufferSubData(a.PIXEL_PACK_BUFFER,0,this.result),a.bindBuffer(a.PIXEL_PACK_BUFFER,null);var o=ze(this.result,4),l=o[0],u=o[1],d=o[2],c=o[3];this.active&&i(ts(l,u,d,c),t)}this.dirty&&(this.dirty=!1,this.active&&this.lastEvent&&!this.options.isRenderPending()&&this.startRead())}}},{key:"reset",value:function(){this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null,this.fence=null,this.readBuffer=null,this.dirty=!1}},{key:"kill",value:function(){this.killed=!0,this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null;var t=this.options.gl;this.fence&&t.deleteSync(this.fence),this.fence=null,this.readBuffer&&t.deleteBuffer(this.readBuffer),this.readBuffer=null}}])})(),no=(function(){function r(n,t){Te(this,r),this.key=n,this.size=t}return Se(r,null,[{key:"compare",value:function(t,e){return t.size>e.size?-1:t.size<e.size||t.key>e.key?1:-1}}])})(),Jn=(function(){function r(){Te(this,r),F(this,"width",0),F(this,"height",0),F(this,"cellSize",0),F(this,"columns",0),F(this,"rows",0),F(this,"cells",{})}return Se(r,[{key:"resizeAndClear",value:function(t,e){this.width=t.width,this.height=t.height,this.cellSize=e,this.columns=Math.ceil(t.width/e),this.rows=Math.ceil(t.height/e),this.cells={}}},{key:"getIndex",value:function(t){var e=Math.floor(t.x/this.cellSize),a=Math.floor(t.y/this.cellSize);return a*this.columns+e}},{key:"add",value:function(t,e,a){var i=new no(t,e),s=this.getIndex(a),o=this.cells[s];o||(o=[],this.cells[s]=o),o.push(i)}},{key:"organize",value:function(){for(var t in this.cells){var e=this.cells[t];e.sort(no.compare)}}},{key:"getLabelsToDisplay",value:function(t,e,a){var i=this.cellSize*this.cellSize,s=i/t/t,o=s*e/i,l=Math.ceil(o),u=[];if(a)for(var d=Math.max(0,Math.floor(a.x1/this.cellSize)),c=Math.min(this.columns-1,Math.floor(a.x2/this.cellSize)),h=Math.max(0,Math.floor(a.y1/this.cellSize)),g=Math.min(this.rows-1,Math.floor(a.y2/this.cellSize)),v=h;v<=g;v++)for(var _=d;_<=c;_++){var b=v*this.columns+_,f=this.cells[b];if(f)for(var y=0;y<Math.min(l,f.length);y++)u.push(f[y].key)}else for(var m in this.cells)for(var p=this.cells[m],x=0;x<Math.min(l,p.length);x++)u.push(p[x].key);return u}}])})();function Ef(r){var n=r.graph,t=r.hoveredNode,e=r.highlightedNodes,a=r.displayedNodeLabels,i=new Set,s=new Set(e);t&&s.add(t);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;n.hasNode(u)&&n.forEachEdge(u,function(g){i.add(g)})}}catch(g){o.e(g)}finally{o.f()}var d=$(a),c;try{var h=function(){var v=c.value;if(s.has(v))return 1;n.forEachEdge(v,function(_,b,f,y){var m=f===v?y:f;a.has(m)&&i.add(_)})};for(d.s();!(c=d.n()).done;)h()}catch(g){d.e(g)}finally{d.f()}return Array.from(i)}var tn=150,nn=50,wf={both:0,node:1,label:2},Af={over:0,above:1,below:2,auto:3},ro=12,Rf=3,Df=(function(){function r(n){Te(this,r),F(this,"labelGrid",new Jn),F(this,"edgeAnchorGrid",new Jn),F(this,"displayedNodeLabels",new Set),F(this,"displayedEdgeLabels",new Set),F(this,"edgeLabelCandidates",[]),F(this,"renderedNodeLabels",new Set),F(this,"labelSizeCache",new Map),F(this,"framePassPoints",new Float32Array(0)),F(this,"labelsDirty",!0),this.internals=n}return Se(r,[{key:"resetFrame",value:function(){this.displayedNodeLabels=new Set,this.renderedNodeLabels=new Set,this.labelSizeCache.clear()}},{key:"clearEdgeLabels",value:function(){this.displayedEdgeLabels=new Set}},{key:"resetLabelGrid",value:function(){this.labelGrid=new Jn,this.edgeAnchorGrid=new Jn}},{key:"processWebGLLabels",value:function(t){for(var e,a=this.internals,i=a.labelProgram,s=a.primitives,o=a.nodeDataCache,l=(s==null||(e=s.nodes)===null||e===void 0||(e=e.label)===null||e===void 0||(e=e.font)===null||e===void 0?void 0:e.family)||"sans-serif",u=new Map,d=0,c=t.length;d<c;d++){var h=t[d],g=o[h];if(!(g.visibility==="hidden"||!g.label)){var v=g.labelFont||l,_=u.get(v);_?_.push(g.label):u.set(v,[g.label])}}var b=$(u),f;try{for(b.s();!(f=b.n()).done;){var y=ze(f.value,2),m=y[0],p=y[1],x=Mr(m),T=x.family,E=x.weight,A=x.style,C=i.registerFont(T,E,A);i.ensureGlyphsReady(p,C)}}catch(R){b.e(R)}finally{b.f()}}},{key:"measureNodeLabel",value:function(t){var e,a;if(!t.label)return{width:0,height:0,textHeight:0};var i=this.internals,s=i.labelProgram,o=i.primitives,l=(e=t.labelSize)!==null&&e!==void 0?e:14,u=t.labelFont||(o==null||(a=o.nodes)===null||a===void 0||(a=a.label)===null||a===void 0||(a=a.font)===null||a===void 0?void 0:a.family)||"sans-serif",d="".concat(t.label,"|").concat(l,"|").concat(u);if(this.labelSizeCache.has(d))return this.labelSizeCache.get(d);var c=Mr(u),h=c.family,g=c.weight,v=c.style,_=s.registerFont(h,g,v),b=s.measureLabel(t.label,l,_);return this.labelSizeCache.set(d,b),b}},{key:"nodeLabelBox",value:function(t,e){var a,i,s,o,l;if(t.visibility==="hidden"||t.labelVisibility==="hidden")return null;var u=this.measureNodeLabel(t),d=u.width,c=u.height,h=u.textHeight;if(!d)return null;var g=(a=(i=this.internals.primitives)===null||i===void 0||(i=i.nodes)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:Fn,v=e+g,_=t.labelBackgroundColor?(s=t.labelBackgroundPadding)!==null&&s!==void 0?s:Li:0,b=d/2,f=c/2,y=b+_,m=f+_,p=h/2,x=0,T=0;switch((o=t.labelPosition)!==null&&o!==void 0?o:"right"){case"left":x=-(v+b);break;case"above":T=-(v+p);break;case"below":T=v+p;break;case"over":break;default:x=v+b}var E=(l=t.labelAngle)!==null&&l!==void 0?l:0,A=Zo({x,y:T},E),C=A.x,R=A.y,z=Math.abs(Math.cos(E)),k=Math.abs(Math.sin(E)),S=z*y+k*m,N=k*y+z*m;return{minX:C-S,maxX:C+S,minY:R-N,maxY:R+N}}},{key:"computeDisplayedNodeLabels",value:function(){var t=this.internals.getCameraState(),e=this.internals.getDimensions(),a=e.width,i=e.height,s=this.internals.viewportToFramedGraph({x:-tn,y:-nn}),o=this.internals.viewportToFramedGraph({x:a+tn,y:-nn}),l=this.internals.viewportToFramedGraph({x:-tn,y:i+nn}),u=this.internals.viewportToFramedGraph({x:a+tn,y:i+nn}),d=Math.min(s.x,o.x,l.x,u.x),c=Math.max(s.x,o.x,l.x,u.x),h=Math.min(s.y,o.y,l.y,u.y),g=Math.max(s.y,o.y,l.y,u.y),v=Ot({x:.5,y:.5,ratio:1,angle:0},{width:a,height:i},this.internals.getGraphDimensions(),this.internals.getStagePadding()),_=function(L){var W=Pn(v,L);return{x:(1+W.x)*a/2,y:(1-W.y)*i/2}},b=_({x:d,y:h}),f=_({x:c,y:h}),y=_({x:d,y:g}),m=_({x:c,y:g}),p={x1:Math.min(b.x,f.x,y.x,m.x),y1:Math.min(b.y,f.y,y.y,m.y),x2:Math.max(b.x,f.x,y.x,m.x),y2:Math.max(b.y,f.y,y.y,m.y)},x=this.internals,T=x.settings,E=x.nodeDataCache,A=x.nodesWithForcedLabels,C=this.labelGrid.getLabelsToDisplay(t.ratio,T.labelDensity,p);wi(C,A);for(var R=0,z=C.length;R<z;R++){var k=C[R],S=E[k];if(!this.displayedNodeLabels.has(k)&&!(S.visibility==="hidden"||S.labelVisibility==="hidden")&&S.label&&!(S.x<d||S.x>c||S.y<h||S.y>g)){var N=this.internals.framedGraphToViewport(S),M=N.x,I=N.y,w=this.internals.scaleSize(S.size);!Ut(S)&&w<T.labelRenderedSizeThreshold||M<-tn-w||M>a+tn+w||I<-nn-w||I>i+nn+w||this.displayedNodeLabels.add(k)}}}},{key:"buildFramePassPoints",value:function(){var t=this.internals,e=t.nodeDataCache,a=t.nodeDataTexture;if(!a)return{data:this.framePassPoints,count:0};var i=this.displayedNodeLabels.size*3;this.framePassPoints.length<i&&(this.framePassPoints=new Float32Array(i));var s=this.framePassPoints,o=0,l=$(this.displayedNodeLabels),u;try{for(l.s();!(u=l.n()).done;){var d,c,h=u.value,g=e[h];if(g){var v=a.getIndex(h);v<0||(s[o*3]=v,s[o*3+1]=(d=Rn[g.labelPosition||kt.labelPosition])!==null&&d!==void 0?d:0,s[o*3+2]=(c=g.labelAngle)!==null&&c!==void 0?c:0,o++)}}}catch(_){l.e(_)}finally{l.f()}return{data:s,count:o}}},{key:"renderWebGLLabels",value:function(t,e){var a=this.internals,i=a.nodeDataCache,s=a.labelProgram,o=a.primitives,l=a.nodeDataTexture,u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;if(!this.renderedNodeLabels.has(h)){var g=i[h];e&&g.labelDepth!==e||(this.renderedNodeLabels.add(h),u.push(h))}}}catch(pe){d.e(pe)}finally{d.f()}if(u.length!==0){if(this.labelsDirty){for(var v,_,b,f=0,y=0,m=u.length;y<m;y++){var p=i[u[y]];f+=p.label.length}s.reallocate(f);for(var x=14,T=(v=o==null||(_=o.nodes)===null||_===void 0||(_=_.label)===null||_===void 0?void 0:_.margin)!==null&&v!==void 0?v:Fn,E=kt.labelPosition,A=(o==null||(b=o.nodes)===null||b===void 0||(b=b.label)===null||b===void 0||(b=b.font)===null||b===void 0?void 0:b.family)||"sans-serif",C=new Map,R=0,z=0,k=u.length;z<k;z++){var S,N,M,I,w=u[z],P=i[w],L=P.labelFont||A,W=C.get(L);if(W===void 0){var H=Mr(L),j=H.family,U=H.weight,q=H.style;W=s.registerFont(j,U,q),C.set(L,W)}var Z={text:P.label,x:P.x,y:P.y,size:(S=P.labelSize)!==null&&S!==void 0?S:x,color:P.labelColor,nodeSize:P.size,margin:T,position:(N=P.labelPosition)!==null&&N!==void 0?N:E,hidden:!1,forceLabel:Ut(P),type:"default",zIndex:(M=P.zIndex)!==null&&M!==void 0?M:0,parentType:"node",parentKey:w,fontKey:W,labelAngle:(I=P.labelAngle)!==null&&I!==void 0?I:0,nodeIndex:l.getIndex(w)},ce=s.processLabel(w,R,Z);R+=ce}s.invalidateBuffers()}s.render(t)}}},{key:"renderBackdrops",value:function(t,e){var a=this.internals,i=a.backdropProgram,s=a.nodeDataCache,o=a.nodesWithBackdrop,l=a.attachmentManager,u=a.pixelRatio,d=a.nodeDataTexture,c=[],h=$(o),g;try{for(h.s();!(g=h.n()).done;){var v,_=g.value,b=s[_];if(!(!b||b.visibility==="hidden")&&!(e&&b.depth!==e)){var f=(v=d?.getIndex(_))!==null&&v!==void 0?v:-1;f<0||c.push({key:_,nodeIndex:f})}}}catch(ve){h.e(ve)}finally{h.f()}if(c.length!==0){i.reallocate(c.length);for(var y=0;y<c.length;y++){var m,p,x,T,E,A,C,R,z=c[y],k=z.key,S=z.nodeIndex,N=s[k],M=this.displayedNodeLabels.has(k),I=M?this.measureNodeLabel(N):{width:0,height:0,textHeight:0},w=I.textHeight,P=I.width,L=I.height,W=0,H=0;if(M&&N.labelAttachment&&l){var j=l.getEntry(k,N.labelAttachment);if(j){var U=N.labelAttachmentPlacement||"below";if(U==="below"||U==="above"){var q=j.height/u;L+=q+Bt,P=Math.max(P,j.width/u),H=U==="below"?(q+Bt)/2:-(q+Bt)/2}else{var Z=j.width/u;P+=Z+Bt,L=Math.max(L,j.height/u),W=U==="right"?(Z+Bt)/2:-(Z+Bt)/2}}}var ce=N.backdropColor?Ht(N.backdropColor):[255,255,255,255],pe=N.backdropShadowColor?Ht(N.backdropShadowColor):[0,0,0,128],Ee=ce.map(function(ve){return ve/255}),Ie=pe.map(function(ve){return ve/255}),se=(m=N.backdropShadowBlur)!==null&&m!==void 0?m:12,te=(p=N.backdropPadding)!==null&&p!==void 0?p:6,ne=N.backdropBorderColor?Ht(N.backdropBorderColor):[0,0,0,0],Ue=ne.map(function(ve){return ve/255}),O=(x=N.backdropBorderWidth)!==null&&x!==void 0?x:0,X=(T=N.backdropCornerRadius)!==null&&T!==void 0?T:0,B=(E=N.backdropLabelPadding)!==null&&E!==void 0?E:-1,ge=B<0?te:B,he=(A=wf[(C=N.backdropArea)!==null&&C!==void 0?C:"both"])!==null&&A!==void 0?A:0,xe={key:k,nodeIndex:S,label:N.label,labelWidth:P,labelHeight:L,textHeight:w,type:"default",position:N.labelPosition||kt.labelPosition,labelAngle:(R=N.labelAngle)!==null&&R!==void 0?R:0,backdropColor:Ee,backdropShadowColor:Ie,backdropShadowBlur:se,backdropPadding:te,backdropBorderColor:Ue,backdropBorderWidth:O,backdropCornerRadius:X,backdropLabelPadding:ge,backdropArea:he,labelBoxOffset:[W,H]};i.processBackdrop(y,xe)}i.invalidateBuffers(),i.render(t)}}},{key:"renderLabelBackgrounds",value:function(t,e){var a=this.internals,i=a.labelBackgroundProgram,s=a.nodeDataCache,o=a.nodeDataTexture,l=tt.nodeLabel.writesPickingThisFrame(this.internals),u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,g=s[h];!g||g.visibility==="hidden"||e&&g.labelDepth!==e||!l&&!g.labelBackgroundColor||u.push(h)}}catch(S){d.e(S)}finally{d.f()}if(u.length!==0){i.reallocate(u.length);for(var v=0;v<u.length;v++){var _,b,f,y,m=u[v],p=s[m],x=(_=o?.getIndex(m))!==null&&_!==void 0?_:-1;if(!(x<0)){var T=this.measureNodeLabel(p),E=T.width,A=T.height,C=T.textHeight,R=jt(this.internals.pickingState,"nodeLabel",m)||jt(this.internals.pickingState,"node",m),z=p.labelBackgroundColor?yt(p.labelBackgroundColor):yt("transparent"),k={nodeIndex:x,id:dr(R),color:z,labelWidth:E,labelHeight:A,textHeight:C,positionMode:(b=Rn[p.labelPosition||kt.labelPosition])!==null&&b!==void 0?b:0,labelAngle:(f=p.labelAngle)!==null&&f!==void 0?f:0,padding:(y=p.labelBackgroundPadding)!==null&&y!==void 0?y:Li};i.processLabelBackground(v,k)}}i.invalidateBuffers(),i.render(t)}}},{key:"cacheAttachments",value:function(t){var e=this.internals,a=e.attachmentManager,i=e.pixelRatio,s=e.nodeDataCache,o=e.nodesWithBackdrop,l=e.graph;if(a){var u=$(o),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(this.displayedNodeLabels.has(c)){var h=s[c];if(!(!h||h.visibility==="hidden")&&!(t&&h.depth!==t)&&h.labelAttachment){var g=l.getNodeAttributes(c),v=this.measureNodeLabel(h),_=v.width,b=v.height,f={node:c,attributes:g,pixelRatio:i,labelWidth:_,labelHeight:b};a.renderAttachment(c,h.labelAttachment,f)}}}}catch(y){u.e(y)}finally{u.f()}a.regenerateAtlas()}}},{key:"renderAttachments",value:function(t,e){var a=this.internals,i=a.attachmentManager,s=a.attachmentProgram,o=a.nodeDataCache,l=a.nodesWithBackdrop,u=a.pixelRatio,d=a.nodeDataTexture;if(!(!i||!s)){var c=0;s.reallocateAttachments(l.size);var h=$(l),g;try{for(h.s();!(g=h.n()).done;){var v,_,b,f,y=g.value;if(this.displayedNodeLabels.has(y)){var m=o[y];if(!(!m||m.visibility==="hidden")&&!(e&&m.labelDepth!==e)&&m.labelAttachment){var p=i.getEntry(y,m.labelAttachment);if(p){var x=(v=d?.getIndex(y))!==null&&v!==void 0?v:-1;if(!(x<0)){var T=this.measureNodeLabel(m),E=T.width,A=T.height,C=T.textHeight,R=(_=nc[m.labelAttachmentPlacement||"below"])!==null&&_!==void 0?_:0;s.processAttachment(c,{nodeIndex:x,atlasX:p.x,atlasY:p.y,atlasW:p.width,atlasH:p.height,attachWidth:p.width/u,attachHeight:p.height/u,positionMode:(b=Rn[m.labelPosition||kt.labelPosition])!==null&&b!==void 0?b:0,attachmentPlacement:R,labelWidth:E,labelHeight:A,textHeight:C,labelAngle:(f=m.labelAngle)!==null&&f!==void 0?f:0}),c++}}}}}}catch(z){h.e(z)}finally{h.f()}c!==0&&(s.reallocateAttachments(c),i.bindTexture(Ha),s.invalidateBuffers(),s.render(t))}}},{key:"computeDisplayedEdgeLabels",value:function(){var t=this.internals,e=t.graph,a=t.stateManager,i=t.settings,s=t.edgesWithForcedLabels,o=a.getHighlightedNodes(),l=i.edgeLabelAnchors==="allNodes"?new Set(this.edgeAnchorGrid.getLabelsToDisplay(this.internals.getCameraState().ratio,i.labelDensity)):this.displayedNodeLabels,u=a.hovered,d=Ef({graph:e,hoveredNode:u?.kind==="node"?u.key:null,displayedNodeLabels:l,highlightedNodes:o});wi(d,s),this.edgeLabelCandidates=d,this.displayedEdgeLabels=new Set}},{key:"filterEdgeLabelsForDepth",value:function(t){for(var e=this.internals,a=e.graph,i=e.nodeDataCache,s=e.edgeDataCache,o=[],l=new Set,u=0,d=this.edgeLabelCandidates.length;u<d;u++){var c=this.edgeLabelCandidates[u];if(!l.has(c)){l.add(c);var h=a.extremities(c),g=i[h[0]],v=i[h[1]],_=s[c];!_||!g||!v||_.visibility==="hidden"||_.labelVisibility==="hidden"||g.visibility==="hidden"||v.visibility==="hidden"||t&&_.labelDepth!==t||_.label&&o.push(c)}}return o}},{key:"renderEdgeLabels",value:function(t,e){var a=this.internals,i=a.graph,s=a.nodeDataCache,o=a.edgeDataCache,l=a.primitives,u=a.edgeLabelProgram,d=a.nodeDataTexture,c=a.edgeDataTexture;if(u){var h=this.filterEdgeLabelsForDepth(e),g=$(h),v;try{for(g.s();!(v=g.n()).done;){var _=v.value;this.displayedEdgeLabels.add(_)}}catch(Z){g.e(Z)}finally{g.f()}if(h.length!==0){if(this.labelsDirty){var b,f,y=0,m=$(h),p;try{for(m.s();!(p=m.n()).done;){var x=p.value;y+=o[x].label.length}}catch(Z){m.e(Z)}finally{m.f()}u.reallocate(y);var T=(b=l==null||(f=l.edges)===null||f===void 0||(f=f.label)===null||f===void 0?void 0:f.margin)!==null&&b!==void 0?b:5,E="over",A=0,C=$(h),R;try{for(C.s();!(R=C.n()).done;){var z,k,S=R.value,N=i.extremities(S),M=N[0],I=N[1],w=s[M],P=s[I],L=o[S],W=d.getIndex(M),H=d.getIndex(I),j=c.getIndex(S),U={text:L.label,x:(w.x+P.x)/2,y:(w.y+P.y)/2,size:ro,color:L.labelColor,nodeSize:0,nodeIndex:-1,margin:T,position:(z=L.labelPosition)!==null&&z!==void 0?z:E,hidden:!1,forceLabel:Ut(L),type:"default",zIndex:(k=L.zIndex)!==null&&k!==void 0?k:0,parentType:"edge",parentKey:S,fontKey:"",labelAngle:0,sourceX:w.x,sourceY:w.y,targetX:P.x,targetY:P.y,sourceSize:w.size,targetSize:P.size,sourceShape:w.shape||"circle",targetShape:P.shape||"circle",edgeSize:L.size,offset:0,edgeAttributes:L,sourceNodeIndex:W,targetNodeIndex:H,edgeIndex:j},q=u.processEdgeLabel(S,A,U);A+=q}}catch(Z){C.e(Z)}finally{C.f()}u.invalidateBuffers()}u.render(t)}}}},{key:"renderEdgeLabelBackgrounds",value:function(t,e){var a,i,s=this.internals,o=s.edgeLabelBackgroundProgram,l=s.edgeLabelProgram,u=s.edgeDataCache,d=s.primitives,c=s.edgeDataTexture;if(!(!c||!l||!o)){var h=tt.edgeLabel.writesPickingThisFrame(this.internals),g=(a=d==null||(i=d.edges)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:5,v="over",_=this.filterEdgeLabelsForDepth(e),b=[],f=$(_),y;try{for(f.s();!(y=f.n()).done;){var m=y.value;!h&&!u[m].labelBackgroundColor||b.push(m)}}catch(w){f.e(w)}finally{f.f()}if(b.length!==0){o.reallocate(b.length);for(var p=0;p<b.length;p++){var x,T,E,A=b[p],C=u[A],R=C.label,z=l.measureLabelAtlasWidth(R),k=(x=C.labelPosition)!==null&&x!==void 0?x:v,S=typeof k=="string"&&(T=Af[k])!==null&&T!==void 0?T:0,N=jt(this.internals.pickingState,"edgeLabel",A)||jt(this.internals.pickingState,"edge",A),M=C.labelBackgroundColor?yt(C.labelBackgroundColor):yt("transparent"),I={edgeIndex:c.getIndex(A),baseFontSize:ro,totalTextWidth:z,positionMode:S,margin:g,padding:(E=C.labelBackgroundPadding)!==null&&E!==void 0?E:Rf,color:M,id:dr(N),edgeAttributes:C};o.processEdgeLabelBackground(p,A,I)}o.invalidateBuffers(),o.render(t)}}}}])})(),Cf=(function(){function r(n,t,e,a){Te(this,r),F(this,"nodeStates",new Map),F(this,"edgeStates",new Map),F(this,"hovered",null),F(this,"dirtyNodes",new Set),F(this,"dirtyEdges",new Set),F(this,"graphStateChanged",!1),F(this,"graphStateFlagsDirty",!1),this.scheduleRefresh=n,this.customNodeStateDefaults=t,this.customEdgeStateDefaults=e,this.customGraphStateDefaults=a,this.graphState=mi(a)}return Se(r,[{key:"getNodeState",value:function(t){t=""+t;var e=this.nodeStates.get(t);return e||(e=bd(this.customNodeStateDefaults),this.nodeStates.set(t,e)),e}},{key:"getEdgeState",value:function(t){t=""+t;var e=this.edgeStates.get(t);return e||(e=yd(this.customEdgeStateDefaults),this.edgeStates.set(t,e)),e}},{key:"getGraphState",value:function(){return this.flushGraphStateFlags(),this.graphState}},{key:"getHighlightedNodes",value:function(){var t=new Set,e=$(this.nodeStates),a;try{for(e.s();!(a=e.n()).done;){var i=ze(a.value,2),s=i[0],o=i[1];o.isHighlighted&&t.add(s)}}catch(l){e.e(l)}finally{e.f()}return t}},{key:"setNodeState",value:function(t,e){t=""+t;var a=this.getNodeState(t);if(xn(a,e)){var i=K(K({},a),e);this.nodeStates.set(t,i),this.dirtyNodes.add(t),this.updateHoveredNodeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setEdgeState",value:function(t,e){t=""+t;var a=this.getEdgeState(t);if(xn(a,e)){var i=K(K({},a),e);this.edgeStates.set(t,i),this.dirtyEdges.add(t),this.updateHoveredEdgeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setGraphState",value:function(t){if(xn(this.graphState,t)){var e=K(K({},this.graphState),t);e.isIdle=!e.isPanning&&!e.isZooming&&!e.isDragging,this.graphState=e,this.graphStateChanged=!0,this.scheduleRefresh()}}},{key:"setNodesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getNodeState(o);if(xn(l,e)){var u=K(K({},l),e);this.nodeStates.set(o,u),this.dirtyNodes.add(o),this.updateHoveredNodeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"setEdgesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getEdgeState(o);if(xn(l,e)){var u=K(K({},l),e);this.edgeStates.set(o,u),this.dirtyEdges.add(o),this.updateHoveredEdgeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"markNodesDirty",value:function(t){var e=$(t),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;this.dirtyNodes.add(i)}}catch(s){e.e(s)}finally{e.f()}this.scheduleRefresh()}},{key:"removeNode",value:function(t){this.nodeStates.delete(t),this.dirtyNodes.delete(t),this.clearHoveredFor("node",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"removeEdge",value:function(t){this.edgeStates.delete(t),this.dirtyEdges.delete(t),this.clearHoveredFor("edge",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"pruneNodes",value:function(t){var e=$(this.nodeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeNode(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"pruneEdges",value:function(t){var e=$(this.edgeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeEdge(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"clearNodes",value:function(){this.nodeStates.clear(),this.dirtyNodes.clear(),this.clearHoveredForKinds(sr("node")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"clearEdges",value:function(){this.edgeStates.clear(),this.dirtyEdges.clear(),this.clearHoveredForKinds(sr("edge")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"resetGraphState",value:function(){this.graphState=mi(this.customGraphStateDefaults),this.graphStateChanged=!1,this.graphStateFlagsDirty=!1}},{key:"clearDirtyTracking",value:function(){this.dirtyNodes.clear(),this.dirtyEdges.clear(),this.graphStateChanged=!1}},{key:"setHovered",value:function(t){this.hovered=t}},{key:"clearHoveredFor",value:function(t,e){this.hovered&&this.hovered.key===e&&sr(t).includes(this.hovered.kind)&&(this.hovered=null)}},{key:"clearHoveredForKinds",value:function(t){this.hovered&&t.includes(this.hovered.kind)&&(this.hovered=null)}},{key:"updateGraphStateFromNodes",value:function(){var t,e=!1,a=!1,i=!1,s=$(this.nodeStates),o;try{for(s.s();!(o=s.n()).done;){var l=ze(o.value,2),u=l[1];if(u.isHovered&&(e=!0),u.isHighlighted&&(a=!0),u.isDragged&&(i=!0),e&&a&&i)break}}catch(c){s.e(c)}finally{s.f()}!e&&((t=this.hovered)===null||t===void 0?void 0:t.kind)==="edge"&&(e=!0);var d=!this.graphState.isPanning&&!this.graphState.isZooming&&!i;(this.graphState.hasHovered!==e||this.graphState.hasHighlighted!==a||this.graphState.isDragging!==i||this.graphState.isIdle!==d)&&(this.graphStateChanged=!0),this.graphState=K(K({},this.graphState),{},{hasHovered:e,hasHighlighted:a,isDragging:i,isIdle:d})}},{key:"updateGraphStateFromEdges",value:function(){var t,e=((t=this.hovered)===null||t===void 0?void 0:t.kind)==="node";if(!e){var a=$(this.edgeStates),i;try{for(a.s();!(i=a.n()).done;){var s=ze(i.value,2),o=s[1];if(o.isHovered){e=!0;break}}}catch(l){a.e(l)}finally{a.f()}}this.graphState.hasHovered!==e&&(this.graphStateChanged=!0),this.graphState=K(K({},this.graphState),{},{hasHovered:e})}},{key:"flushGraphStateFlags",value:function(){this.graphStateFlagsDirty&&(this.updateGraphStateFromNodes(),this.updateGraphStateFromEdges(),this.graphStateFlagsDirty=!1)}},{key:"updateHoveredNodeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="node"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getNodeState(o);this.nodeStates.set(o,K(K({},l),{},{isHovered:!1})),this.dirtyNodes.add(o)}this.hovered={kind:"node",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="node"&&this.hovered.key===t&&(this.hovered=null)}},{key:"updateHoveredEdgeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="edge"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getEdgeState(o);this.edgeStates.set(o,K(K({},l),{},{isHovered:!1})),this.dirtyEdges.add(o)}this.hovered={kind:"edge",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="edge"&&this.hovered.key===t&&(this.hovered=null)}}])})(),ao=1,io=2,oo=3,so=4,kf=(function(r){function n(t,e){var a,i,s,o,l,u=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};Te(this,n),l=Xe(this,n),F(l,"nodeReducer",null),F(l,"edgeReducer",null),F(l,"stageCanvas",null),F(l,"mouseLayer",null),F(l,"gestureHint",null),F(l,"extraElements",{}),F(l,"webGLContext",null),F(l,"pickingFrameBuffer",null),F(l,"pickingTexture",null),F(l,"pickingDepthBuffer",null),F(l,"activeListeners",{}),F(l,"nodeVariableEntries",[]),F(l,"edgeVariableEntries",[]),F(l,"edgePathsByName",new Map),F(l,"nodeProgramIndex",{}),F(l,"edgeProgramIndex",{}),F(l,"edgeTextureIndexCache",{}),F(l,"nodeGraphCoords",{}),F(l,"nodeExtent",{x:[0,1],y:[0,1]}),F(l,"matrix",ft()),F(l,"invMatrix",ft()),F(l,"correctionRatio",1),F(l,"frameId",0),F(l,"customBBox",null),F(l,"gpuTimerExt",void 0),F(l,"activeGpuTimerQuery",null),F(l,"pendingGpuTimerQueries",[]),F(l,"normalizationFunction",ha({x:[0,1],y:[0,1]})),F(l,"graphToViewportRatio",1),F(l,"pickingState",rf()),F(l,"prevNodeVisibilities",{}),F(l,"width",0),F(l,"height",0),F(l,"autoRescaleFrozen",!1),F(l,"stylesDeclaration",null),F(l,"resolvedStageStyle",{}),F(l,"renderFrame",null),F(l,"contextLost",!1),F(l,"pendingProcess","full"),F(l,"needToRefreshState",!1),F(l,"checkEdgesEventsFrame",null),F(l,"edgeStyleAnalysis",{dependency:"static",xAttribute:null,yAttribute:null}),F(l,"depthLayers",oe(ca)),F(l,"customLayerPrograms",new Map),F(l,"nodeShapeSlug",null),F(l,"sdfAtlas",null),F(l,"depthRanges",{nodes:{},edges:{}}),F(l,"nodeBaseDepth",{}),F(l,"edgeBaseDepth",{});var d=u.primitives,c=u.styles,h=u.settings,g=h===void 0?{}:h,v=u.nodeReducer,_=u.edgeReducer,b=u.customNodeState,f=u.customEdgeState,y=u.customGraphState;l.stateManager=new Cf(function(){return l.scheduleStateRefresh()},b,f,y);var m=d??Cd;l.stylesDeclaration=c?{nodes:(a=c.nodes)!==null&&a!==void 0?a:Ir.nodes,edges:(i=c.edges)!==null&&i!==void 0?i:Ir.edges,stage:c.stage}:Ir,l.nodeReducer=v??null,l.edgeReducer=_??null;var p=yi(l.stylesDeclaration.nodes);l.nodeReducer&&(p.dependency="graph-state"),l.edgeStyleAnalysis=yi(l.stylesDeclaration.edges),l.edgeReducer&&(l.edgeStyleAnalysis.dependency="graph-state"),l.stylesDeclaration.stage&&(l.resolvedStageStyle=Ei(l.stylesDeclaration.stage,l.stateManager.graphState));var x=Gd(g);if(zr(x),x.enableNodeDrag){var T=p.xAttribute,E=p.yAttribute;if((!T||!E)&&!x.dragPositionToAttributes)throw new Error('Sigma: `enableNodeDrag` is true but position attribute names could not be inferred from styles. Either use attribute bindings for x/y in your node styles (e.g. `x: { attribute: "x" }`), or provide a `dragPositionToAttributes` setting.')}if(Nd(t),!(e instanceof HTMLElement))throw new Error("Sigma: container should be an html element.");l.container=e,l.edgeGroups=new nf(t,function(P,L){for(var W=0;W<P.length;W++){var H=l.stateManager.getEdgeState(P[W]);H.parallelIndex=W,H.parallelCount=L}});var A=new tf(t,l.viewportToGraph.bind(l),l.setNodesState.bind(l),function(P,L){return l.emit(P,L)});if(l.depthLayers=(s=m.depthLayers)!==null&&s!==void 0?s:oe(ca),!(c!=null&&c.nodes)&&!ua.every(function(P){return l.depthLayers.includes(P)}))throw new Error("Sigma: depthLayers must include ".concat(ua.join(", ")," for the built-in node styles."));if(!(c!=null&&c.edges)&&!da.every(function(P){return l.depthLayers.includes(P)}))throw new Error("Sigma: depthLayers must include ".concat(da.join(", ")," for the built-in edge styles."));l.itemBuckets={nodes:new Ui(l.depthLayers),edges:new Ui(l.depthLayers)},l.initWebGLContext(),l.mouseLayer=In("div",{position:"absolute",touchAction:"none",userSelect:"none"},{class:"sigma-mouse"}),l.container.appendChild(l.mouseLayer),l.resolvedStageStyle.background&&(l.container.style.backgroundColor=l.resolvedStageStyle.background),l.resolvedStageStyle.cursor&&(l.container.style.cursor=l.resolvedStageStyle.cursor);var C=new Bh(l.webGLContext),R=new ji(l.webGLContext,{channels:1}),z=new jh(l.webGLContext),k=new ji(l.webGLContext,{channels:4}),S=l.webGLContext,N=new Sf({gl:S,getFrameBuffer:function(){return l.pickingFrameBuffer},getPixelRatio:function(){return l.internals.pixelRatio},getDownSizingRatio:function(){return l.internals.settings.pickingDownSizingRatio},isRenderPending:function(){return l.renderFrame!==null},onIndex:function(L,W){var H;return Os(l.internals,(H=l.pickingState.lookup[L])!==null&&H!==void 0?H:null,W)}}),M=l.initPrograms(m,x),I=m==null||(o=m.nodes)===null||o===void 0?void 0:o.labelAttachments,w=null;return I&&Object.keys(I).length>0&&(w=new Wh(S,I,function(){return l.scheduleRender()})),l.internals=K(K({nodeDataCache:{},edgeDataCache:{},nodesWithForcedLabels:new Set,nodesWithBackdrop:new Set,edgesWithForcedLabels:new Set,settings:x,primitives:m,pixelRatio:fa(),graph:t,stateManager:l.stateManager,dragManager:A,hoverResolver:N,nodeStyleAnalysis:p,pickingState:l.pickingState},M),{},{attachmentManager:w,nodeDataTexture:C,nodeFrameTexture:R,edgeDataTexture:z,edgeFrameTexture:k,getDimensions:function(){return l.getDimensions()},getGraphDimensions:function(){return l.getGraphDimensions()},getStagePadding:function(){return l.getStagePadding()},getCameraState:function(){return l.camera.getState()},getHitAtPosition:function(L){return l.getHitAtPosition(L)},setNodeState:function(L,W){return l.setNodeState(L,W)},setEdgeState:function(L,W){return l.setEdgeState(L,W)},updateContainerCursor:function(){return l.updateContainerCursor()},scheduleRefresh:function(){return l.scheduleRefresh()},viewportToFramedGraph:function(L){return l.viewportToFramedGraph(L)},viewportToGraph:function(L){return l.viewportToGraph(L)},framedGraphToViewport:function(L){return l.framedGraphToViewport(L)},scaleSize:function(L){return l.scaleSize(L)},emit:function(L,W){return l.emit(L,W)}}),l.labelRenderer=new Df(l.internals),l.resize(),l.initializeWebGLLabels(),l.camera=new Vi,l.bindCameraHandlers(),l.mouseCaptor=new Zh(l.mouseLayer,l),l.mouseCaptor.setSettings(l.internals.settings),l.touchCaptor=new ef(l.mouseLayer,l),l.touchCaptor.setSettings(l.internals.settings),l.bindEventHandlers(),l.bindGraphHandlers(),l.handleSettingsUpdate(),l.refresh(),l}return Ye(n,r),Se(n,[{key:"initializeWebGLLabels",value:function(){this.sdfAtlas=new ln,this.sdfAtlas.registerFont({family:"sans-serif",weight:"normal",style:"normal"})}},{key:"resetWebGLTexture",value:function(){var e=this.webGLContext;if(!this.pickingFrameBuffer)return this;var a=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),i=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);e.bindFramebuffer(e.FRAMEBUFFER,this.pickingFrameBuffer),this.pickingTexture&&e.deleteTexture(this.pickingTexture);var s=e.createTexture();s&&(e.bindTexture(e.TEXTURE_2D,s),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,a,i,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,s,0),this.pickingTexture=s),this.pickingDepthBuffer&&e.deleteRenderbuffer(this.pickingDepthBuffer);var o=e.createRenderbuffer();return o&&(e.bindRenderbuffer(e.RENDERBUFFER,o),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,a,i),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,o),this.pickingDepthBuffer=o),e.bindFramebuffer(e.FRAMEBUFFER,null),this}},{key:"bindCameraHandlers",value:function(){var e=this;return this.activeListeners.camera=function(){e.refreshMatrices(),e.labelRenderer.labelsDirty=!0,e.scheduleRender()},this.activeListeners.cameraAnimationStart=function(a){var i=a.from,s=a.to;i.ratio!==s.ratio&&e.stateManager.setGraphState({isZooming:!0})},this.activeListeners.cameraAnimationEnd=function(){e.stateManager.setGraphState({isZooming:!1})},this.camera.on("updated",this.activeListeners.camera),this.camera.on("animationStart",this.activeListeners.cameraAnimationStart),this.camera.on("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"unbindCameraHandlers",value:function(){return this.camera.removeListener("updated",this.activeListeners.camera),this.camera.removeListener("animationStart",this.activeListeners.cameraAnimationStart),this.camera.removeListener("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"getHitAtPosition",value:function(e){var a;if(this.contextLost)return null;var i=this.webGLContext;i.bindFramebuffer(i.FRAMEBUFFER,this.pickingFrameBuffer);var s=qu(i,this.pickingFrameBuffer,e.x,e.y,this.internals.pixelRatio,this.internals.settings.pickingDownSizingRatio),o=ts.apply(void 0,oe(s));return(a=this.pickingState.lookup[o])!==null&&a!==void 0?a:null}},{key:"bindEventHandlers",value:function(){return cf(this.internals,this.mouseCaptor,this.touchCaptor,this.activeListeners),this}},{key:"bindGraphHandlers",value:function(){var e=this;return hf({graph:this.internals.graph,edgeGroups:this.edgeGroups,updateNode:this.updateNode.bind(this),removeNode:this.removeNode.bind(this),addEdge:this.addEdge.bind(this),updateEdge:this.updateEdge.bind(this),removeEdge:this.removeEdge.bind(this),clearEdgeState:this.clearEdgeState.bind(this),clearNodeState:this.clearNodeState.bind(this),clearEdgeIndices:this.clearEdgeIndices.bind(this),clearNodeIndices:this.clearNodeIndices.bind(this),refresh:this.refresh.bind(this),scheduleProcess:function(){e.pendingProcess="full",e.scheduleRender()},markNodesDirty:function(i){e.internals.nodeStyleAnalysis.dependency==="graph-state"&&e.stateManager.markNodesDirty(i)}},this.activeListeners),this}},{key:"unbindGraphHandlers",value:function(){ff(this.internals.graph,this.activeListeners)}},{key:"getNodeShapeId",value:function(e){return this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&e.shape&&e.shape in this.internals.nodeShapeMap?this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[e.shape]]:ir(e.shape||"circle")}},{key:"processNodes",value:function(){var e=this,a=this.internals.graph,i=this.internals.settings,s=this.getDimensions(),o=i.autoRescale,l=i.autoRescaleContent,u=this.nodeExtent;if(o===!1){var d=s.width,c=s.height;u={x:[-d/2,d/2],y:[-c/2,c/2]}}else(o!=="once"||!this.autoRescaleFrozen)&&(u=this.computeNodeExtent(),l!=="positions"&&!this.customBBox&&(u=mf({extent:u,coords:this.nodeGraphCoords,nodeData:this.internals.nodeDataCache,dimensions:s,stagePadding:this.getStagePadding(),zoomToSizeRatioFunction:i.zoomToSizeRatioFunction,itemSizesReference:i.itemSizesReference,fitLabels:l==="labels",nodeLabelBox:function(H,j){return e.labelRenderer.nodeLabelBox(H,j)}})),o==="once"&&(this.autoRescaleFrozen=!0));this.nodeExtent=u,this.normalizationFunction=ha(this.customBBox||this.nodeExtent);var h=new Vi,g=Ot(h.getState(),s,this.getGraphDimensions(),this.getStagePadding());this.labelRenderer.labelGrid.resizeAndClear(s,i.labelGridCellSize),this.labelRenderer.edgeAnchorGrid.resizeAndClear(s,i.labelGridCellSize);var v=i.renderEdgeLabels&&i.edgeLabelAnchors==="allNodes",_=!1;Qn(this.pickingState,"node");for(var b=a.nodes(),f=0,y=b.length;f<y;f++){var m=b[f],p=this.internals.nodeDataCache[m],x=this.nodeGraphCoords[m];p.x=x.x,p.y=x.y,this.normalizationFunction.applyTo(p),p.visibility!==this.prevNodeVisibilities[m]&&(_=!0),typeof p.label=="string"&&p.visibility!=="hidden"&&p.labelVisibility!=="hidden"&&this.labelRenderer.labelGrid.add(m,p.size,this.framedGraphToViewport(p,{matrix:g})),v&&p.visibility!=="hidden"&&this.labelRenderer.edgeAnchorGrid.add(m,p.size,this.framedGraphToViewport(p,{matrix:g}))}this.labelRenderer.labelGrid.organize(),this.labelRenderer.edgeAnchorGrid.organize(),this.nodeProgram.reallocate(b.length);var T=0;this.depthRanges.nodes={},this.nodeBaseDepth={};var E=this.internals.nodeDataCache,A=$(this.depthLayers),C;try{for(A.s();!(C=A.n()).done;){var R=C.value,z=this.itemBuckets.nodes.getSorted(R,function(W){return E[W].zIndex});if(z.length!==0){this.depthRanges.nodes[R]=[{offset:T,count:z.length}];var k=$(z),S;try{for(k.s();!(S=k.n()).done;){var N=S.value;this.nodeBaseDepth[N]=R,Zi(this.pickingState,"node",N),this.addNodeToProgram(N,T++)}}catch(W){k.e(W)}finally{k.f()}}}}catch(W){A.e(W)}finally{A.f()}this.nodeProgram.invalidateBuffers();for(var M=0,I=b.length;M<I;M++)this.prevNodeVisibilities[b[M]]=this.internals.nodeDataCache[b[M]].visibility;this.labelRenderer.processWebGLLabels(b);var w=$(this.customLayerPrograms.values()),P;try{for(w.s();!(P=w.n()).done;){var L=P.value.program;L.cacheData&&L.cacheData()}}catch(W){w.e(W)}finally{w.f()}return _}},{key:"processEdges",value:function(){var e=this.internals.graph,a=e.edges();this.edgeProgram.reallocate(a.length);var i=0;Qn(this.pickingState,"edge"),this.depthRanges.edges={},this.edgeBaseDepth={};var s=this.internals.edgeDataCache,o=$(this.depthLayers),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=this.itemBuckets.edges.getSorted(u,function(v){return s[v].zIndex});if(d.length!==0){this.depthRanges.edges[u]=[{offset:i,count:d.length}];var c=$(d),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;this.edgeBaseDepth[g]=u,Zi(this.pickingState,"edge",g),this.addEdgeToProgram(g,i++)}}catch(v){c.e(v)}finally{c.f()}}}}catch(v){o.e(v)}finally{o.f()}this.edgeProgram.invalidateBuffers()}},{key:"updateNodeDepthRanges",value:function(e,a,i){var s=this.nodeProgramIndex[e];s!==void 0&&(Di(this.depthRanges.nodes,a,s),Ci(this.depthRanges.nodes,i,s))}},{key:"updateEdgeDepthRanges",value:function(e,a,i){var s=this.edgeProgramIndex[e];s!==void 0&&(Di(this.depthRanges.edges,a,s),Ci(this.depthRanges.edges,i,s))}},{key:"handleSettingsUpdate",value:function(){var e=this,a=this.internals.settings;return this.camera.minRatio=a.minCameraRatio,this.camera.maxRatio=a.maxCameraRatio,this.camera.enabledZooming=a.enableCameraZooming,this.camera.enabledPanning=a.enableCameraPanning,this.camera.enabledRotation=a.enableCameraRotation,a.cameraPanBoundaries?this.camera.constrainState=function(i){return e.cleanCameraState(i,a.cameraPanBoundaries&&Le(a.cameraPanBoundaries)==="object"?a.cameraPanBoundaries:{})}:this.camera.constrainState=null,this.camera.setState(this.camera.getState()),this.mouseLayer.style.touchAction=a.gestureTarget==="graph"?"none":a.gestureTarget==="shared"?"pan-x pan-y":"auto",a.gestureTarget!=="shared"&&this.gestureHint&&(this.gestureHint.kill(),this.gestureHint=null),this.mouseCaptor.setSettings(this.internals.settings),this.touchCaptor.setSettings(this.internals.settings),this}},{key:"cleanCameraState",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=a.tolerance,s=i===void 0?0:i,o=a.boundaries,l=K({},e),u=o||this.nodeExtent,d=ze(u.x,2),c=d[0],h=d[1],g=ze(u.y,2),v=g[0],_=g[1],b=[this.graphToViewport({x:c,y:v},{cameraState:e}),this.graphToViewport({x:h,y:v},{cameraState:e}),this.graphToViewport({x:c,y:_},{cameraState:e}),this.graphToViewport({x:h,y:_},{cameraState:e})],f=1/0,y=-1/0,m=1/0,p=-1/0;b.forEach(function(N){var M=N.x,I=N.y;f=Math.min(f,M),y=Math.max(y,M),m=Math.min(m,I),p=Math.max(p,I)});var x=y-f,T=p-m,E=this.getDimensions(),A=E.width,C=E.height,R=0,z=0;if(x>=A?y<A-s?R=y-(A-s):f>s&&(R=f-s):y>A+s?R=y-(A+s):f<-s&&(R=f+s),T>=C?p<C-s?z=p-(C-s):m>s&&(z=m-s):p>C+s?z=p-(C+s):m<-s&&(z=m+s),R||z){var k=this.viewportToFramedGraph({x:0,y:0},{cameraState:e}),S=this.viewportToFramedGraph({x:R,y:z},{cameraState:e});R=S.x-k.x,z=S.y-k.y,l.x+=R,l.y+=z}return l}},{key:"refreshMatrices",value:function(){var e=this.camera.getState(),a=this.getDimensions(),i=this.getGraphDimensions(),s=this.getStagePadding();this.matrix=Ot(e,a,i,s),this.invMatrix=Ot(e,a,i,s,!0),this.correctionRatio=Uu(this.matrix,e,a),this.graphToViewportRatio=this.getGraphToViewportRatio()}},{key:"processData",value:function(){var e;this.emit("beforeProcess"),(e=this.internals.attachmentManager)===null||e===void 0||e.clear();var a=K({},this.pickingState.idsByKind),i=this.processNodes();(this.pendingProcess==="full"||i)&&this.processEdges(),af(this.pickingState,this.internals),of(a,this.pickingState.idsByKind)||this.internals.hoverResolver.invalidate(),this.pendingProcess="none",this.emit("afterProcess")}},{key:"render",value:function(){var e=this;if(this.contextLost)return this;this.emit("beforeRender");var a=function(){return e.internals.hoverResolver.frameRendered(),e.emit("afterRender"),e};if(this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null),this.resize(),(this.pendingProcess!=="none"||this.needToRefreshState)&&(this.labelRenderer.labelsDirty=!0),this.pendingProcess!=="none"&&this.processData(),this.needToRefreshState&&this.refreshState(),this.needToRefreshState=!1,this.stateManager.clearDirtyTracking(),this.pendingProcess!=="none"&&this.processData(),this.clear(),this.resetWebGLTexture(),!this.internals.graph.order)return a();var i=this.mouseCaptor,s=this.camera.isAnimating()||i.isMoving||i.draggedEvents||i.currentWheelDirection;if(this.refreshMatrices(),this.frameId++,this.internals.settings.renderEdgeLabels&&!this.internals.edgeLabelProgram){var o=this.createEdgeLabelPrograms(),l=o.labelProgram,u=o.labelBackgroundProgram;this.internals.edgeLabelProgram=l,this.internals.edgeLabelBackgroundProgram=u}var d=this.internals.settings.DEBUG_logRenderStats?this.getDebugPrograms():null;d&&d.forEach(function(Z){return Z.resetDebugStats()}),this.internals.settings.DEBUG_gpuTimerQueries&&this.beginGpuTimerQuery(),this.internals.nodeFrameTexture.ensureCapacity(this.internals.nodeDataTexture.getCapacity()),this.internals.edgeFrameTexture.ensureCapacity(this.internals.edgeDataTexture.getCapacity());var c=this.getRenderParams(),h=tt.edge.writesPickingThisFrame(this.internals)?c:K(K({},c),{},{pickingFrameBuffer:null});this.labelRenderer.resetFrame();var g=this.webGLContext,v=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),_=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);if(g.bindFramebuffer(g.FRAMEBUFFER,this.pickingFrameBuffer),g.viewport(0,0,v,_),g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT),g.bindFramebuffer(g.FRAMEBUFFER,null),g.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT),this.internals.nodeDataTexture.upload(),this.internals.edgeDataTexture.upload(),this.nodeProgram.uploadLayerTexture(),this.edgeProgram.uploadAttributeTexture(),this.emit("afterTexturesUpload"),this.internals.nodeDataTexture.bind(oo),this.internals.edgeDataTexture.bind(so),this.edgeFramePass.run(c,this.internals.edgeFrameTexture,this.internals.edgeDataTexture.getHighWaterMark(),this.edgeProgram.getAttributeTexture(),this.nodeProgram.getAttributeTexture()),this.internals.edgeFrameTexture.bind(ao),this.internals.settings.renderLabels){this.labelRenderer.computeDisplayedNodeLabels();var b=this.labelRenderer.buildFramePassPoints(),f=b.data,y=b.count;this.nodeFramePass.run(f,y,this.internals.nodeFrameTexture,c,this.nodeProgram.getAttributeTexture()),this.internals.nodeFrameTexture.bind(io)}this.internals.settings.renderEdgeLabels&&this.labelRenderer.computeDisplayedEdgeLabels();var m=$(this.customLayerPrograms.values()),p;try{for(m.s();!(p=m.n()).done;){var x=p.value.program;x.preRender&&x.preRender(c)}}catch(Z){m.e(Z)}finally{m.f()}g.bindFramebuffer(g.FRAMEBUFFER,null),g.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);var T=!this.internals.settings.hideLabelsOnMove||!s,E=$(this.depthLayers),A;try{for(E.s();!(A=E.n()).done;){var C=A.value,R=$(this.customLayerPrograms.values()),z;try{for(R.s();!(z=R.n()).done;){var k=z.value;k.depth===C&&k.program.render(c)}}catch(Z){R.e(Z)}finally{R.f()}var S=this.depthRanges.edges[C];if(S&&(!this.internals.settings.hideEdgesOnMove||!s)){var N=$(S),M;try{for(N.s();!(M=N.n()).done;){var I=M.value,w=I.offset,P=I.count;P>0&&this.edgeProgram.render(h,w,P)}}catch(Z){N.e(Z)}finally{N.f()}}this.internals.settings.renderEdgeLabels&&T&&(this.labelRenderer.renderEdgeLabelBackgrounds(tt.edgeLabel.writesPickingThisFrame(this.internals)?c:K(K({},c),{},{pickingFrameBuffer:null}),C),this.labelRenderer.renderEdgeLabels(c,C)),this.labelRenderer.cacheAttachments(C),this.labelRenderer.renderBackdrops(K(K({},c),{},{pickingFrameBuffer:null}),C);var L=this.depthRanges.nodes[C];if(L){var W=$(L),H;try{for(W.s();!(H=W.n()).done;){var j=H.value,U=j.offset,q=j.count;q>0&&this.nodeProgram.render(c,U,q)}}catch(Z){W.e(Z)}finally{W.f()}}T&&(this.labelRenderer.renderAttachments(K(K({},c),{},{pickingFrameBuffer:null}),C),this.labelRenderer.renderLabelBackgrounds(tt.nodeLabel.writesPickingThisFrame(this.internals)?c:K(K({},c),{},{pickingFrameBuffer:null}),C),this.internals.settings.renderLabels&&this.labelRenderer.renderWebGLLabels(c,C))}}catch(Z){E.e(Z)}finally{E.f()}return this.labelRenderer.labelsDirty=!1,this.internals.settings.DEBUG_displayPickingLayer&&(g.bindFramebuffer(g.READ_FRAMEBUFFER,this.pickingFrameBuffer),g.bindFramebuffer(g.DRAW_FRAMEBUFFER,null),g.blitFramebuffer(0,0,v,_,0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio,g.COLOR_BUFFER_BIT,g.NEAREST)),this.internals.settings.DEBUG_gpuTimerQueries&&this.endGpuTimerQuery(),this.pollGpuTimerQueries(),d&&this.logRenderStats(d),a()}},{key:"getDebugPrograms",value:function(){return[this.nodeProgram,this.edgeProgram,this.internals.labelProgram,this.internals.edgeLabelProgram,this.internals.edgeLabelBackgroundProgram,this.internals.backdropProgram,this.internals.labelBackgroundProgram,this.internals.attachmentProgram].filter(function(e){return e!==null})}},{key:"logRenderStats",value:function(e){var a={},i=$(e),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;a[o.constructor.name]=K({},o.debugStats)}}catch(l){i.e(l)}finally{i.f()}console.log("[sigma] DEBUG_logRenderStats: frame #".concat(this.frameId)),console.table(a)}},{key:"getGpuTimerExtension",value:function(){return this.gpuTimerExt===void 0&&(this.gpuTimerExt=this.webGLContext.getExtension("EXT_disjoint_timer_query_webgl2"),this.gpuTimerExt||console.warn("Sigma: DEBUG_gpuTimerQueries is enabled, but this browser/driver doesn't support EXT_disjoint_timer_query_webgl2.")),this.gpuTimerExt}},{key:"beginGpuTimerQuery",value:function(){var e=this.getGpuTimerExtension();if(e){var a=this.webGLContext,i=a.createQuery();i&&(a.beginQuery(e.TIME_ELAPSED_EXT,i),this.activeGpuTimerQuery=i)}}},{key:"endGpuTimerQuery",value:function(){!this.gpuTimerExt||!this.activeGpuTimerQuery||(this.webGLContext.endQuery(this.gpuTimerExt.TIME_ELAPSED_EXT),this.pendingGpuTimerQueries.push({query:this.activeGpuTimerQuery,frameId:this.frameId}),this.activeGpuTimerQuery=null)}},{key:"pollGpuTimerQueries",value:function(){if(this.pendingGpuTimerQueries.length!==0){var e=this.webGLContext,a=this.gpuTimerExt;if(!a){this.pendingGpuTimerQueries.forEach(function(c){var h=c.query;return e.deleteQuery(h)}),this.pendingGpuTimerQueries=[];return}var i=e.getParameter(a.GPU_DISJOINT_EXT),s=[],o=$(this.pendingGpuTimerQueries),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if(!e.getQueryParameter(u.query,e.QUERY_RESULT_AVAILABLE)){s.push(u);continue}if(!i){var d=e.getQueryParameter(u.query,e.QUERY_RESULT);console.log("[sigma] DEBUG_gpuTimerQueries: frame #".concat(u.frameId," GPU time = ").concat((d/1e6).toFixed(2),"ms"))}e.deleteQuery(u.query)}}catch(c){o.e(c)}finally{o.f()}this.pendingGpuTimerQueries=s}}},{key:"postEvaluateNode",value:function(e,a,i){var s=e;s.x===void 0&&(s.x=a.x),s.y===void 0&&(s.y=a.y),e.highlighted=i.isHighlighted;for(var o=0,l=this.nodeVariableEntries.length;o<l;o++){var u,d,c=ze(this.nodeVariableEntries[o],2),h=c[0],g=c[1];s[h]=(u=(d=s[h])!==null&&d!==void 0?d:a[h])!==null&&u!==void 0?u:g.default}}},{key:"addNode",value:function(e){var a=this.internals.graph.getNodeAttributes(e),i=this.stateManager.getNodeState(e),s=this.internals.nodeDataCache[e]||{};if(Ti(this.stylesDeclaration.nodes,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateNode(s,a,i),this.nodeReducer){var o=this.nodeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=K(K({},s),o)}if(typeof s.x!="number"||typeof s.y!="number")throw new Error('Sigma: could not find a valid position (x, y) for node "'.concat(e,'". ')+"Provide coordinates via node attributes, styles, or a nodeReducer.");this.internals.nodeShapeMap?(!s.shape||!(s.shape in this.internals.nodeShapeMap))&&(s.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(s.shape=this.nodeShapeSlug),this.internals.nodeDataCache[e]=s,this.nodeGraphCoords[e]={x:s.x,y:s.y},Jt(this.internals.nodesWithForcedLabels,e,Ut(s)),Jt(this.internals.nodesWithBackdrop,e,Ri(s)),this.itemBuckets.nodes.set(e,s.depth)}},{key:"updateNode",value:function(e){this.addNode(e);var a=this.internals.nodeDataCache[e];this.normalizationFunction.applyTo(a)}},{key:"removeNode",value:function(e){Qi(this.pickingState,"node",e),this.itemBuckets.nodes.remove(e),delete this.internals.nodeDataCache[e],delete this.nodeGraphCoords[e],delete this.nodeProgramIndex[e],this.internals.nodeDataTexture.free(e),this.internals.dragManager.removeNode(e),this.stateManager.removeNode(e),this.internals.nodesWithForcedLabels.delete(e),this.internals.nodesWithBackdrop.delete(e)}},{key:"postEvaluateEdge",value:function(e,a){for(var i=e,s=0,o=this.edgeVariableEntries.length;s<o;s++){var l,u,d=ze(this.edgeVariableEntries[s],2),c=d[0],h=d[1];i[c]=(l=(u=i[c])!==null&&u!==void 0?u:a[c])!==null&&l!==void 0?l:h.default}}},{key:"applyEdgeSpread",value:function(e,a,i){var s;if(!(i.parallelCount<=1)){var o=this.internals.graph.source(e),l=this.internals.graph.target(e),u=o===l,d=u?a.selfLoopPath||a.path:a.parallelPath||a.path,c=d?this.edgePathsByName.get(d):void 0;if(c!=null&&c.spread){var h=(s=a.parallelSpread)!==null&&s!==void 0?s:.25,g=c.spread.compute(i.parallelIndex,i.parallelCount,h);!u&&this.internals.graph.isDirected(e)&&o>l&&(g=-g),a[c.spread.variable]=g}}}},{key:"addEdge",value:function(e){var a=this.internals.graph.getEdgeAttributes(e),i=this.stateManager.getEdgeState(e),s={};if(Si(this.stylesDeclaration.edges,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateEdge(s,a),this.edgeReducer){var o=this.edgeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=K(K({},s),o)}this.applyEdgeSpread(e,s,i),this.internals.edgeDataCache[e]=s,Jt(this.internals.edgesWithForcedLabels,e,Ut(s)),this.itemBuckets.edges.set(e,s.depth)}},{key:"updateEdge",value:function(e){this.addEdge(e)}},{key:"removeEdge",value:function(e){this.itemBuckets.edges.remove(e),delete this.internals.edgeDataCache[e],delete this.edgeProgramIndex[e],delete this.edgeTextureIndexCache[e],this.internals.edgeDataTexture.free(e),Qi(this.pickingState,"edge",e),this.stateManager.removeEdge(e),this.internals.edgesWithForcedLabels.delete(e)}},{key:"clearNodeIndices",value:function(){var e;this.labelRenderer.resetLabelGrid(),this.autoRescaleFrozen||(this.nodeExtent={x:[0,1],y:[0,1]}),this.internals.nodeDataCache={},this.nodeGraphCoords={},this.nodeProgramIndex={},(e=this.internals.nodeDataTexture)===null||e===void 0||e.clear(),this.internals.nodesWithForcedLabels.clear(),this.internals.nodesWithBackdrop.clear(),this.prevNodeVisibilities={},this.itemBuckets.nodes.clearAll(),this.depthRanges.nodes={},this.nodeBaseDepth={}}},{key:"clearEdgeIndices",value:function(){var e;this.internals.edgeDataCache={},this.edgeProgramIndex={},this.edgeTextureIndexCache={},(e=this.internals.edgeDataTexture)===null||e===void 0||e.clear(),this.internals.edgesWithForcedLabels.clear(),this.itemBuckets.edges.clearAll(),this.depthRanges.edges={},this.edgeBaseDepth={},this.edgeGroups.clear()}},{key:"clearIndices",value:function(){this.clearEdgeIndices(),this.clearNodeIndices()}},{key:"clearNodeState",value:function(){this.labelRenderer.resetFrame(),this.internals.nodesWithBackdrop.clear(),this.internals.dragManager.clear(),this.autoRescaleFrozen=!1,this.stateManager.clearNodes(),Qn(this.pickingState,"node")}},{key:"clearEdgeState",value:function(){this.labelRenderer.clearEdgeLabels(),this.stateManager.clearEdges(),Qn(this.pickingState,"edge")}},{key:"clearState",value:function(){this.clearEdgeState(),this.clearNodeState(),this.stateManager.resetGraphState()}},{key:"addNodeToProgram",value:function(e,a){var i,s=this.internals.nodeDataCache[e];this.internals.nodeDataTexture.allocate(e),(i=this.internals.nodeDataTexture).updateNode.apply(i,[e,s.x,s.y,s.size,this.getNodeShapeId(s)].concat(oe(Gr(s)),[s.color]));var o=this.internals.nodeDataTexture.getIndex(e);this.nodeProgram.process(jt(this.pickingState,"node",e),a,s,o),this.nodeProgramIndex[e]=a}},{key:"addEdgeToProgram",value:function(e,a){var i,s,o=this.internals.edgeDataCache[e],l=this.internals.graph.source(e),u=this.internals.graph.target(e),d=this.internals.edgeDataTexture.allocate(e);this.edgeTextureIndexCache[e]=d;var c=l===u,h=!c&&((i=(s=this.stateManager.getEdgeState(e))===null||s===void 0?void 0:s.parallelCount)!==null&&i!==void 0?i:1)>1,g=this.edgeProgram.resolveEdgeIds(o,c,h),v=g.pathId,_=g.headId,b=g.tailId,f=g.headLengthRatio,y=g.tailLengthRatio;this.internals.edgeDataTexture.updateEdge(e,this.internals.nodeDataTexture.getIndex(l),this.internals.nodeDataTexture.getIndex(u),o.size,f,y,v,_,b),this.edgeProgram.process(jt(this.pickingState,"edge",e),a,this.internals.nodeDataCache[l],this.internals.nodeDataCache[u],o,d),this.edgeProgramIndex[e]=a}},{key:"getRenderParams",value:function(){return{frameId:this.frameId,matrix:this.matrix,invMatrix:this.invMatrix,width:this.width,height:this.height,pixelRatio:this.internals.pixelRatio,zoomRatio:this.camera.ratio,cameraAngle:this.camera.angle,sizeRatio:1/this.scaleSize(),correctionRatio:this.correctionRatio,downSizingRatio:this.internals.settings.pickingDownSizingRatio,minEdgeThickness:this.internals.settings.minEdgeThickness,antiAliasingFeather:this.internals.settings.antiAliasingFeather,nodePickingPadding:this.internals.settings.nodePickingPadding,edgePickingPadding:this.internals.settings.edgePickingPadding,labelPickingPadding:this.internals.settings.labelPickingPadding,nodeDataTextureUnit:oo,nodeDataTextureWidth:this.internals.nodeDataTexture.getTextureWidth(),nodeFrameTextureUnit:io,nodeFrameTextureWidth:this.internals.nodeFrameTexture.getTextureWidth(),edgeDataTextureUnit:so,edgeDataTextureWidth:this.internals.edgeDataTexture.getTextureWidth(),edgeFrameTextureUnit:ao,edgeFrameTextureWidth:this.internals.edgeFrameTexture.getTextureWidth(),pickingFrameBuffer:this.pickingFrameBuffer,labelPixelSnapping:this.internals.settings.labelPixelSnapping?1:0}}},{key:"getStagePadding",value:function(){var e=this.internals.settings,a=e.stagePadding,i=e.autoRescale;return i&&a||0}},{key:"getLayerElement",value:function(e){if(e==="mouse")return this.mouseLayer;var a=this.extraElements[e];if(!a)throw new Error('Sigma: layer "'.concat(e,'" does not exist'));return a}},{key:"initWebGLContext",value:function(){var e=this,a=this.createWebGLContext("stage");this.stageCanvas=this.extraElements.stage,this.webGLContext=a,this.stageCanvas.addEventListener("webglcontextlost",function(i){e.webGLContext&&(i.preventDefault(),e.contextLost=!0,e.renderFrame&&(cancelAnimationFrame(e.renderFrame),e.renderFrame=null),e.gpuTimerExt=void 0,e.activeGpuTimerQuery=null,e.pendingGpuTimerQueries=[],e.emit("webglContextLost"))}),this.stageCanvas.addEventListener("webglcontextrestored",function(){requestAnimationFrame(function(){e.webGLContext&&!e.webGLContext.isContextLost()&&e.restoreWebGLContext()})}),this.initPickingFramebuffer()}},{key:"initPickingFramebuffer",value:function(){var e=this.webGLContext,a=e.createFramebuffer();if(!a)throw new Error("Sigma: cannot create picking frame buffer");e.bindFramebuffer(e.FRAMEBUFFER,a);var i=e.createTexture();if(!i)throw new Error("Sigma: cannot create picking texture");e.bindTexture(e.TEXTURE_2D,i),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,i,0);var s=e.createRenderbuffer();if(!s)throw new Error("Sigma: cannot create picking depth buffer");if(e.bindRenderbuffer(e.RENDERBUFFER,s),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,1,1),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,s),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw new Error("Sigma: picking framebuffer is not complete");e.bindFramebuffer(e.FRAMEBUFFER,null),this.pickingFrameBuffer=a,this.pickingTexture=i,this.pickingDepthBuffer=s}},{key:"initPrograms",value:function(e,a){var i=this,s=this.webGLContext,o=Ch(s,this.pickingFrameBuffer,i,e?.nodes,a.antialiasNodes),l=o.nodeProgram,u=o.labelProgram,d=o.backdropProgram,c=o.labelBackgroundProgram,h=o.attachmentProgram,g=o.framePass,v=o.shapeSlug,_=o.shapeNameToIndex,b=o.shapeGlobalIds,f=o.variables;this.nodeProgram=l,this.nodeFramePass=g,this.nodeVariableEntries=Object.entries(f),v&&(this.nodeShapeSlug=v);var y=kh(s,this.pickingFrameBuffer,i,e?.edges,a.antialiasEdges,e?.nodes),m=y.edgeProgram,p=y.createLabelPrograms,x=y.framePass,T=y.variables,E=y.paths;return this.createEdgeLabelPrograms=p,this.edgeProgram=m,this.edgeFramePass=x,this.edgeVariableEntries=Object.entries(T),this.edgePathsByName=new Map(E.map(function(A){return[A.name,A]})),{labelProgram:u,edgeLabelProgram:null,edgeLabelBackgroundProgram:null,backdropProgram:d,labelBackgroundProgram:c,attachmentProgram:h,nodeShapeMap:_??null,nodeGlobalShapeIds:b??null}}},{key:"restoreWebGLContext",value:function(){var e,a,i,s,o,l=this.internals;this.initPickingFramebuffer(),(e=l.nodeDataTexture)===null||e===void 0||e.restore(),(a=l.nodeFrameTexture)===null||a===void 0||a.restore(),(i=l.edgeDataTexture)===null||i===void 0||i.restore(),(s=l.edgeFrameTexture)===null||s===void 0||s.restore(),(o=l.attachmentManager)===null||o===void 0||o.restore(),l.hoverResolver.reset(),Object.assign(l,this.initPrograms(l.primitives,l.settings));var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;c.program.kill(),c.program=c.factory(this.webGLContext)}}catch(h){u.e(h)}finally{u.f()}this.contextLost=!1,this.emit("webglContextRestored"),this.refresh()}},{key:"createLayer",value:function(e,a){var i=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};if(this.extraElements[e])throw new Error('Sigma: a layer named "'.concat(e,'" already exists'));var s=In(a,{position:"absolute"},{class:"sigma-".concat(e)});return i.style&&Object.assign(s.style,i.style),this.extraElements[e]=s,"beforeLayer"in i&&i.beforeLayer?this.getLayerElement(i.beforeLayer).before(s):"afterLayer"in i&&i.afterLayer?this.getLayerElement(i.afterLayer).after(s):this.container.appendChild(s),s}},{key:"createCanvas",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.createLayer(e,"canvas",a)}},{key:"createWebGLContext",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=this.createCanvas(e,a);a.hidden&&i.remove();var s=i.getContext("webgl2",K({preserveDrawingBuffer:!1,antialias:!1,depth:!0},a));if(!s)throw new Error("Sigma: WebGL 2 is not supported by your browser. Please use a modern browser (Chrome 56+, Firefox 51+, Safari 15+, Edge 79+).");return s.blendFunc(s.ONE,s.ONE_MINUS_SRC_ALPHA),s}},{key:"killLayer",value:function(e){if(e==="stage"||e==="mouse")throw new Error('Sigma: cannot kill built-in layer "'.concat(e,'"'));var a=this.extraElements[e];if(!a)throw new Error("Sigma: cannot kill layer ".concat(e,", which does not exist"));return a.remove(),delete this.extraElements[e],this}},{key:"getWebGLContext",value:function(){if(!this.webGLContext)throw new Error("Sigma: WebGL context is not available");return this.webGLContext}},{key:"getNodeDataTexture",value:function(){if(!this.internals.nodeDataTexture)throw new Error("Sigma: node data texture is not available");return this.internals.nodeDataTexture}},{key:"getNormalizationFunction",value:function(){return this.normalizationFunction}},{key:"addCustomLayerProgram",value:function(e,a,i){var s;if(!this.depthLayers.includes(a))throw new Error('Sigma: cannot add custom layer program at depth "'.concat(a,'", ')+"it must be declared in primitives.depthLayers. Current layers: ".concat(this.depthLayers.join(", ")));(s=this.customLayerPrograms.get(e))===null||s===void 0||s.program.kill();var o=i(this.webGLContext);return this.customLayerPrograms.set(e,{depth:a,factory:i,program:o}),o.cacheData&&o.cacheData(),this.scheduleRender(),this}},{key:"removeCustomLayerProgram",value:function(e){var a=this.customLayerPrograms.get(e);return a&&(a.program.kill(),this.customLayerPrograms.delete(e),this.scheduleRender()),this}},{key:"getCamera",value:function(){return this.camera}},{key:"setCamera",value:function(e){return this.camera.cancelAnimation(),this.unbindCameraHandlers(),this.camera=e,this.bindCameraHandlers(),this.scheduleRender(),this}},{key:"getContainer",value:function(){return this.container}},{key:"getGraph",value:function(){return this.internals.graph}},{key:"setGraph",value:function(e){return e===this.internals.graph?this:(this.stateManager.pruneNodes(function(a){return e.hasNode(a)}),this.stateManager.pruneEdges(function(a){return e.hasEdge(a)}),this.unbindGraphHandlers(),this.checkEdgesEventsFrame!==null&&(cancelAnimationFrame(this.checkEdgesEventsFrame),this.checkEdgesEventsFrame=null),this.internals.graph=e,this.autoRescaleFrozen=!1,this.bindGraphHandlers(),this.refresh(),this)}},{key:"getMouseCaptor",value:function(){return this.mouseCaptor}},{key:"getTouchCaptor",value:function(){return this.touchCaptor}},{key:"getDimensions",value:function(){return{width:this.width,height:this.height}}},{key:"getGraphDimensions",value:function(){var e=this.customBBox||this.nodeExtent;return{width:e.x[1]-e.x[0]||1,height:e.y[1]-e.y[0]||1}}},{key:"getNodeDisplayData",value:function(e){var a=this.internals.nodeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getEdgeDisplayData",value:function(e){var a=this.internals.edgeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getNodeState",value:function(e){return this.stateManager.getNodeState(e)}},{key:"getEdgeState",value:function(e){return this.stateManager.getEdgeState(e)}},{key:"getGraphState",value:function(){return this.stateManager.getGraphState()}},{key:"setNodeState",value:function(e,a){return this.stateManager.setNodeState(e,a),this}},{key:"setEdgeState",value:function(e,a){return this.stateManager.setEdgeState(e,a),this}},{key:"setGraphState",value:function(e){return this.stateManager.setGraphState(e),this}},{key:"_setPanning",value:function(e){this.stateManager.setGraphState({isPanning:e})}},{key:"_setZooming",value:function(e){this.stateManager.setGraphState({isZooming:e})}},{key:"_hasNodeDrag",value:function(){var e=this.internals.dragManager;return!!(e.pendingNode||e.session)}},{key:"_showGestureHint",value:function(e){var a=this.internals.settings;a.gestureTarget==="shared"&&(this.gestureHint=this.gestureHint||new Tf(this.container),this.gestureHint.show(e,a))}},{key:"setNodesState",value:function(e,a){return this.stateManager.setNodesState(e,a),this}},{key:"setEdgesState",value:function(e,a){return this.stateManager.setEdgesState(e,a),this}},{key:"updateContainerCursor",value:function(){var e=this.stateManager.hovered,a=this.resolvedStageStyle.cursor||"";this.container.style.cursor=e&&sf(this.internals,e)||a}},{key:"refreshStageStyle",value:function(){this.resolvedStageStyle=Ei(this.stylesDeclaration.stage,this.stateManager.graphState),this.resolvedStageStyle.background!==void 0&&(this.container.style.backgroundColor=this.resolvedStageStyle.background),this.updateContainerCursor()}},{key:"getNodeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedNodeLabels)}},{key:"getEdgeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedEdgeLabels)}},{key:"getSettings",value:function(){return K({},this.internals.settings)}},{key:"getSetting",value:function(e){return this.internals.settings[e]}},{key:"getStyles",value:function(){return K({},this.stylesDeclaration)}},{key:"getPrimitives",value:function(){return K({},this.internals.primitives)}},{key:"setSetting",value:function(e,a){return this.internals.settings[e]=a,zr(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"updateSetting",value:function(e,a){return this.setSetting(e,a(this.internals.settings[e])),this}},{key:"setSettings",value:function(e){return this.internals.settings=K(K({},this.internals.settings),e),zr(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"resize",value:function(e){var a=this.width,i=this.height;if(this.width=this.container.offsetWidth,this.height=this.container.offsetHeight,this.internals.pixelRatio=fa(),this.width===0)if(this.internals.settings.allowInvalidContainer)this.width=1;else throw new Error("Sigma: Container has no width. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(this.height===0)if(this.internals.settings.allowInvalidContainer)this.height=1;else throw new Error("Sigma: Container has no height. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(!e&&a===this.width&&i===this.height)return this;this.labelRenderer.labelsDirty=!0;for(var s=0,o=[this.mouseLayer].concat(oe(Object.values(this.extraElements)));s<o.length;s++){var l=o[s];l.style.width=this.width+"px",l.style.height=this.height+"px"}return this.webGLContext&&(this.stageCanvas.setAttribute("width",this.width*this.internals.pixelRatio+"px"),this.stageCanvas.setAttribute("height",this.height*this.internals.pixelRatio+"px"),this.webGLContext.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio)),this.emit("resize"),this}},{key:"clear",value:function(){return this.emit("beforeClear"),this.webGLContext.bindFramebuffer(WebGLRenderingContext.FRAMEBUFFER,null),this.webGLContext.clear(WebGLRenderingContext.COLOR_BUFFER_BIT),this.emit("afterClear"),this}},{key:"scheduleStateRefresh",value:function(){this.needToRefreshState=!0,this.scheduleRender()}},{key:"refreshState",value:function(){var e=this,a;this.stateManager.flushGraphStateFlags();var i=this.stateManager.graphStateChanged&&this.internals.nodeStyleAnalysis.dependency==="graph-state",s=this.stateManager.graphStateChanged&&this.edgeStyleAnalysis.dependency==="graph-state",o=!1;if(i)this.internals.graph.forEachNode(function(v){e.refreshNodeState(v)&&(o=!0)});else if(this.internals.nodeStyleAnalysis.dependency!=="static"){var l=$(this.stateManager.dirtyNodes),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;this.refreshNodeState(d)&&(o=!0)}}catch(v){l.e(v)}finally{l.f()}}if(s)this.internals.graph.forEachEdge(function(v){e.refreshEdgeState(v)&&(o=!0)});else if(this.edgeStyleAnalysis.dependency!=="static"){var c=$(this.stateManager.dirtyEdges),h;try{for(c.s();!(h=c.n()).done;){var g=h.value;this.refreshEdgeState(g)&&(o=!0)}}catch(v){c.e(v)}finally{c.f()}}this.stateManager.graphStateChanged&&(a=this.stylesDeclaration)!==null&&a!==void 0&&a.stage&&this.refreshStageStyle(),this.stateManager.clearDirtyTracking(),o&&(this.pendingProcess="full")}},{key:"refreshNodeState",value:function(e){var a=this.internals.nodeDataCache[e];if(!a||this.nodeReducer){var i,s,o,l,u=(i=this.internals.nodeDataCache[e])===null||i===void 0?void 0:i.depth,d=(s=this.internals.nodeDataCache[e])===null||s===void 0?void 0:s.zIndex,c=(o=this.internals.nodeDataCache[e])===null||o===void 0?void 0:o.labelAttachment;this.updateNode(e);var h=this.internals.nodeDataCache[e];this.internals.attachmentManager&&h.labelAttachment!==c&&this.internals.attachmentManager.invalidateNode(e);var g;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&h.shape&&h.shape in this.internals.nodeShapeMap?g=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[h.shape]]:g=ir(h.shape||"circle"),(l=this.internals.nodeDataTexture).updateNode.apply(l,[e,h.x,h.y,h.size,g].concat(oe(Gr(h)),[h.color])),u&&h.depth!==u&&this.updateNodeDepthRanges(e,u,h.depth);var v=this.nodeProgramIndex[e];return v!==void 0&&(this.addNodeToProgram(e,v),this.nodeProgram.invalidateBuffers()),d!==void 0&&h.zIndex!==d}var _=this.internals.graph.getNodeAttributes(e),b=this.stateManager.getNodeState(e),f=a.size,y=a.shape,m=a.depth,p=a.zIndex,x=a.labelAttachment,T=a.rotationAlignment,E=a.labelRotationAlignment,A=a.color;Ti(this.stylesDeclaration.nodes,_,b,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateNode(a,_,b);var C=this.nodeGraphCoords[e],R=a.x!==C.x||a.y!==C.y;if(R&&(C.x=a.x,C.y=a.y),this.normalizationFunction.applyTo(a),this.internals.nodeShapeMap?(!a.shape||!(a.shape in this.internals.nodeShapeMap))&&(a.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(a.shape=this.nodeShapeSlug),this.internals.attachmentManager&&a.labelAttachment!==x&&this.internals.attachmentManager.invalidateNode(e),Jt(this.internals.nodesWithForcedLabels,e,Ut(a)),Jt(this.internals.nodesWithBackdrop,e,Ri(a)),R||a.size!==f||a.shape!==y||a.rotationAlignment!==T||a.labelRotationAlignment!==E||a.color!==A){var z,k;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&a.shape&&a.shape in this.internals.nodeShapeMap?k=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[a.shape]]:k=ir(a.shape||"circle"),(z=this.internals.nodeDataTexture).updateNode.apply(z,[e,a.x,a.y,a.size,k].concat(oe(Gr(a)),[a.color]))}this.itemBuckets.nodes.set(e,a.depth),a.depth!==m&&this.updateNodeDepthRanges(e,m,a.depth);var S=this.nodeProgramIndex[e];return S!==void 0&&(this.addNodeToProgram(e,S),this.nodeProgram.invalidateBuffers()),a.zIndex!==p}},{key:"refreshEdgeState",value:function(e){var a=this.internals.edgeDataCache[e];if(!a||this.edgeReducer){var i=a?.depth,s=a?.zIndex;this.updateEdge(e);var o=this.internals.edgeDataCache[e];i&&o.depth!==i&&this.updateEdgeDepthRanges(e,i,o.depth);var l=this.edgeProgramIndex[e];return l!==void 0&&(this.addEdgeToProgram(e,l),this.edgeProgram.invalidateBuffers()),s!==void 0&&o.zIndex!==s}var u=this.internals.graph.getEdgeAttributes(e),d=this.stateManager.getEdgeState(e),c=a.depth,h=a.zIndex,g=a.size,v=a.path,_=a.selfLoopPath,b=a.parallelPath,f=a.head,y=a.tail;Si(this.stylesDeclaration.edges,u,d,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateEdge(a,u),this.applyEdgeSpread(e,a,d),Jt(this.internals.edgesWithForcedLabels,e,Ut(a)),this.itemBuckets.edges.set(e,a.depth),a.depth!==c&&this.updateEdgeDepthRanges(e,c,a.depth);var m=this.edgeProgramIndex[e];if(m!==void 0){var p=a.size!==g||a.path!==v||a.selfLoopPath!==_||a.parallelPath!==b||a.head!==f||a.tail!==y;if(p)this.addEdgeToProgram(e,m),this.edgeProgram.invalidateBuffers();else{var x=this.internals.graph.source(e),T=this.internals.graph.target(e),E=this.internals.nodeDataCache[x],A=this.internals.nodeDataCache[T],C=this.edgeTextureIndexCache[e];this.edgeProgram.process(jt(this.pickingState,"edge",e),m,E,A,a,C),this.edgeProgram.invalidateBuffers()}}return a.zIndex!==h}},{key:"refresh",value:function(e){var a=this,i=e?.skipIndexation!==void 0?e?.skipIndexation:!1,s=e?.schedule!==void 0?e.schedule:!1,o=!e||!e.partialGraph;if(o)this.clearEdgeIndices(),this.clearNodeIndices(),this.internals.graph.forEachNode(function(E){return a.addNode(E)}),this.edgeGroups.rebuild(),this.internals.graph.forEachEdge(function(E){return a.addEdge(E)}),this.pendingProcess="full";else{for(var l,u,d=((l=e.partialGraph)===null||l===void 0?void 0:l.nodes)||[],c=0,h=d?.length||0;c<h;c++){var g,v,_=""+d[c],b=(g=this.internals.nodeDataCache[_])===null||g===void 0?void 0:g.labelAttachment;if(this.updateNode(_),this.internals.attachmentManager&&((v=this.internals.nodeDataCache[_])!==null&&v!==void 0&&v.labelAttachment||b)&&this.internals.attachmentManager.invalidateNode(_),i){var f=this.nodeProgramIndex[_];if(f===void 0)throw new Error('Sigma: node "'.concat(_,`" can't be repaint`));this.addNodeToProgram(_,f)}}i&&d.length>0&&(this.nodeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0);for(var y=(e==null||(u=e.partialGraph)===null||u===void 0?void 0:u.edges)||[],m=0,p=y.length;m<p;m++){var x=""+y[m];if(this.updateEdge(x),i){var T=this.edgeProgramIndex[x];if(T===void 0)throw new Error('Sigma: edge "'.concat(x,`" can't be repaint`));this.addEdgeToProgram(x,T)}}i&&y.length>0&&(this.edgeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0),!i&&this.pendingProcess!=="full"&&(this.pendingProcess=y.length>0?"full":"nodes")}return s?this.scheduleRender():this.render(),this}},{key:"scheduleRender",value:function(){var e=this;return this.renderFrame||(this.renderFrame=requestAnimationFrame(function(){e.render()})),this}},{key:"scheduleRefresh",value:function(e){return this.refresh(K(K({},e),{},{schedule:!0}))}},{key:"getViewportZoomedState",value:function(e,a){var i=this.camera.getState(),s=i.ratio,o=i.angle,l=i.x,u=i.y,d=this.internals.settings,c=d.minCameraRatio,h=d.maxCameraRatio;typeof h=="number"&&(a=Math.min(a,h)),typeof c=="number"&&(a=Math.max(a,c));var g=a/s,v={x:this.width/2,y:this.height/2},_=this.viewportToFramedGraph(e),b=this.viewportToFramedGraph(v);return{angle:o,x:(_.x-b.x)*(1-g)+l,y:(_.y-b.y)*(1-g)+u,ratio:a}}},{key:"viewRectangle",value:function(){var e=this.viewportToFramedGraph({x:0,y:0}),a=this.viewportToFramedGraph({x:this.width,y:0}),i=this.viewportToFramedGraph({x:0,y:this.height});return{x1:e.x,y1:e.y,x2:a.x,y2:a.y,height:a.y-i.y}}},{key:"framedGraphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?Ot(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding()):this.matrix),o=Pn(s,e);return{x:(1+o.x)*this.width/2,y:(1-o.y)*this.height/2}}},{key:"viewportToFramedGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?Ot(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding(),!0):this.invMatrix),o=Pn(s,{x:e.x/this.width*2-1,y:1-e.y/this.height*2});return isNaN(o.x)&&(o.x=0),isNaN(o.y)&&(o.y=0),o}},{key:"viewportToGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.normalizationFunction.inverse(this.viewportToFramedGraph(e,a))}},{key:"graphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.framedGraphToViewport(this.normalizationFunction(e),a)}},{key:"graphToFramedGraph",value:function(e){return this.normalizationFunction(e)}},{key:"framedGraphToGraph",value:function(e){return this.normalizationFunction.inverse(e)}},{key:"getGraphToViewportRatio",value:function(){var e={x:0,y:0},a={x:1,y:1},i=Math.sqrt(Math.pow(e.x-a.x,2)+Math.pow(e.y-a.y,2)),s=this.graphToViewport(e),o=this.graphToViewport(a),l=Math.sqrt(Math.pow(s.x-o.x,2)+Math.pow(s.y-o.y,2));return l/i}},{key:"computeNodeExtent",value:function(){var e=this.nodeGraphCoords,a=Object.keys(e);if(!a.length)return{x:[0,1],y:[0,1]};for(var i=1/0,s=-1/0,o=1/0,l=-1/0,u=0,d=a.length;u<d;u++){var c=e[a[u]],h=c.x,g=c.y;h<i&&(i=h),h>s&&(s=h),g<o&&(o=g),g>l&&(l=g)}return{x:[i,s],y:[o,l]}}},{key:"getBBox",value:function(){return this.nodeExtent}},{key:"getCustomBBox",value:function(){return this.customBBox}},{key:"setCustomBBox",value:function(e){return this.customBBox=e,this.scheduleRender(),this}},{key:"kill",value:function(){var e,a,i,s,o;this.emit("kill"),this.removeAllListeners(),this.camera.cancelAnimation(),this.unbindCameraHandlers(),window.removeEventListener("resize",this.activeListeners.handleResize),this.mouseCaptor.kill(),this.touchCaptor.kill(),this.internals.hoverResolver.kill(),this.unbindGraphHandlers(),this.clearIndices(),this.clearState(),this.internals.nodeDataCache={},this.internals.edgeDataCache={},this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null);for(var l=this.container;l.firstChild;)l.removeChild(l.firstChild);this.nodeProgram.kill(),this.nodeFramePass.kill(),this.edgeProgram.kill(),this.edgeFramePass.kill(),this.internals.labelProgram.kill(),(e=this.internals.edgeLabelProgram)===null||e===void 0||e.kill(),(a=this.internals.edgeLabelBackgroundProgram)===null||a===void 0||a.kill(),this.internals.backdropProgram.kill(),this.internals.labelBackgroundProgram.kill(),(i=this.internals.attachmentProgram)===null||i===void 0||i.kill(),(s=this.internals.attachmentManager)===null||s===void 0||s.kill(),this.internals.attachmentProgram=null,this.internals.attachmentManager=null;var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value.program;c.kill()}}catch(v){u.e(v)}finally{u.f()}if(this.customLayerPrograms.clear(),this.sdfAtlas&&(this.sdfAtlas=null),this.internals.nodeDataTexture&&(this.internals.nodeDataTexture.kill(),this.internals.nodeDataTexture=null),this.internals.nodeFrameTexture&&(this.internals.nodeFrameTexture.kill(),this.internals.nodeFrameTexture=null),this.internals.edgeDataTexture&&(this.internals.edgeDataTexture.kill(),this.internals.edgeDataTexture=null),this.internals.edgeFrameTexture&&(this.internals.edgeFrameTexture.kill(),this.internals.edgeFrameTexture=null),this.webGLContext){var h;(h=this.webGLContext.getExtension("WEBGL_lose_context"))===null||h===void 0||h.loseContext(),this.webGLContext=null}(o=this.gestureHint)===null||o===void 0||o.kill(),this.gestureHint=null,this.mouseLayer.remove();for(var g in this.extraElements)this.extraElements[g].remove();this.extraElements={}}},{key:"scaleSize",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:1,a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:this.camera.ratio;return e/this.internals.settings.zoomToSizeRatioFunction(a)*(this.getSetting("itemSizesReference")==="positions"?a*this.graphToViewportRatio:1)}},{key:"getStageCanvas",value:function(){return this.stageCanvas}},{key:"getMouseLayer",value:function(){return this.mouseLayer}}])})(Na),Lf=kf,Ur,lo;function Us(){if(lo)return Ur;lo=1;function r(t){return!t||typeof t!="object"||typeof t=="function"||Array.isArray(t)||t instanceof Set||t instanceof Map||t instanceof RegExp||t instanceof Date}function n(t,e){t=t||{};var a={};for(var i in e){var s=t[i],o=e[i];if(!r(o)){a[i]=n(s,o);continue}s===void 0?a[i]=o:a[i]=s}return a}return Ur=n,Ur}var jr,uo;function Pf(){if(uo)return jr;uo=1;var r=mr();return jr=function(t){if(!r(t))throw new Error("graphology-utils/infer-type: expecting a valid graphology instance.");var e=t.type;return e!=="mixed"?e:t.directedSize===0&&t.undirectedSize===0||t.directedSize>0&&t.undirectedSize>0?"mixed":t.directedSize>0?"directed":"undirected"},jr}var Hr,co;function js(){if(co)return Hr;co=1;function r(n){if(typeof n!="function")throw new Error("obliterator/iterator: expecting a function!");this.next=n}return typeof Symbol<"u"&&(r.prototype[Symbol.iterator]=function(){return this}),r.of=function(){var n=arguments,t=n.length,e=0;return new r(function(){return e>=t?{done:!0}:{done:!1,value:n[e++]}})},r.empty=function(){var n=new r(function(){return{done:!0}});return n},r.fromSequence=function(n){var t=0,e=n.length;return new r(function(){return t>=e?{done:!0}:{done:!1,value:n[t++]}})},r.is=function(n){return n instanceof r?!0:typeof n=="object"&&n!==null&&typeof n.next=="function"},Hr=r,Hr}var $r={},ho;function qa(){return ho||(ho=1,(function(r){var n=Math.pow(2,8)-1,t=Math.pow(2,16)-1,e=Math.pow(2,32)-1,a=Math.pow(2,7)-1,i=Math.pow(2,15)-1,s=Math.pow(2,31)-1;r.getPointerArray=function(l){var u=l-1;if(u<=n)return Uint8Array;if(u<=t)return Uint16Array;if(u<=e)return Uint32Array;throw new Error("mnemonist: Pointer Array of size > 4294967295 is not supported.")},r.getSignedPointerArray=function(l){var u=l-1;return u<=a?Int8Array:u<=i?Int16Array:u<=s?Int32Array:Float64Array},r.getNumberType=function(l){return l===(l|0)?Math.sign(l)===-1?l<=127&&l>=-128?Int8Array:l<=32767&&l>=-32768?Int16Array:Int32Array:l<=255?Uint8Array:l<=65535?Uint16Array:Uint32Array:Float64Array};var o={Uint8Array:1,Int8Array:2,Uint16Array:3,Int16Array:4,Uint32Array:5,Int32Array:6,Float32Array:7,Float64Array:8};r.getMinimalRepresentation=function(l,u){var d=null,c=0,h,g,v,_,b;for(_=0,b=l.length;_<b;_++)v=u?u(l[_]):l[_],g=r.getNumberType(v),h=o[g.name],h>c&&(c=h,d=g);return d},r.isTypedArray=function(l){return typeof ArrayBuffer<"u"&&ArrayBuffer.isView(l)},r.concat=function(){var l=0,u,d,c;for(u=0,c=arguments.length;u<c;u++)l+=arguments[u].length;var h=new arguments[0].constructor(l);for(u=0,d=0;u<c;u++)h.set(arguments[u],d),d+=arguments[u].length;return h},r.indices=function(l){for(var u=r.getPointerArray(l),d=new u(l),c=0;c<l;c++)d[c]=c;return d}})($r)),$r}var Vr,fo;function If(){if(fo)return Vr;fo=1;var r=js(),n=qa().getPointerArray;function t(e,a){arguments.length<2&&(a=e,e=Array);var i=n(a);this.size=0,this.length=a,this.dense=new i(a),this.sparse=new i(a),this.vals=new e(a)}return t.prototype.clear=function(){this.size=0},t.prototype.has=function(e){var a=this.sparse[e];return a<this.size&&this.dense[a]===e},t.prototype.get=function(e){var a=this.sparse[e];if(a<this.size&&this.dense[a]===e)return this.vals[a]},t.prototype.set=function(e,a){var i=this.sparse[e];return i<this.size&&this.dense[i]===e?(this.vals[i]=a,this):(this.dense[this.size]=e,this.sparse[e]=this.size,this.vals[this.size]=a,this.size++,this)},t.prototype.delete=function(e){var a=this.sparse[e];return a>=this.size||this.dense[a]!==e?!1:(a=this.dense[this.size-1],this.dense[this.sparse[e]]=a,this.sparse[a]=this.sparse[e],this.size--,!0)},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=0;i<this.size;i++)e.call(a,this.vals[i],this.dense[i])},t.prototype.keys=function(){var e=this.size,a=this.dense,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.values=function(){var e=this.size,a=this.vals,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.entries=function(){var e=this.size,a=this.dense,i=this.vals,s=0;return new r(function(){if(s<e){var o=[a[s],i[s]];return s++,{value:o}}return{done:!0}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.entries),t.prototype.inspect=function(){for(var e=new Map,a=0;a<this.size;a++)e.set(this.dense[a],this.vals[a]);return Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.length=this.length,this.vals.constructor!==Array&&(e.type=this.vals.constructor.name),e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),Vr=t,Vr}var qr,go;function Ff(){if(go)return qr;go=1;var r=js(),n=qa().getPointerArray;function t(e){var a=n(e);this.start=0,this.size=0,this.capacity=e,this.dense=new a(e),this.sparse=new a(e)}return t.prototype.clear=function(){this.start=0,this.size=0},t.prototype.has=function(e){if(this.size===0)return!1;var a=this.sparse[e],i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;return i&&this.dense[a]===e},t.prototype.enqueue=function(e){var a=this.sparse[e];if(this.size!==0){var i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;if(i&&this.dense[a]===e)return this}return a=(this.start+this.size)%this.capacity,this.dense[a]=e,this.sparse[e]=a,this.size++,this},t.prototype.dequeue=function(){if(this.size!==0){var e=this.start;this.size--,this.start++,this.start===this.capacity&&(this.start=0);var a=this.dense[e];return this.sparse[a]=this.capacity,a}},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=this.capacity,s=this.size,o=this.start,l=0;l<s;)e.call(a,this.dense[o],l,this),o++,l++,o===i&&(o=0)},t.prototype.values=function(){var e=this.dense,a=this.capacity,i=this.size,s=this.start,o=0;return new r(function(){if(o>=i)return{done:!0};var l=e[s];return s++,o++,s===a&&(s=0),{value:l,done:!1}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.values),t.prototype.inspect=function(){var e=[];return this.forEach(function(a){e.push(a)}),Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.capacity=this.capacity,e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),qr=t,qr}var Xr,po;function Nf(){if(po)return Xr;po=1;function r(t){return function(e){return typeof e!="number"&&(e=e.length),Math.floor(t()*e)}}var n=r(Math.random);return n.createRandomIndex=r,Xr=n,Xr}var er={},wn={},vo;function Hs(){if(vo)return wn;vo=1;function r(e){return typeof e!="number"||isNaN(e)?1:e}function n(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getNodeAttributes(d))},i.fromEntry=function(u,d){return o(d)}):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createNodeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){return s(e(d,u.getNodeAttributes(d)))},i.fromEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l),i}function t(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getEdgeAttributes(d))},i.fromEntry=function(u,d){return o(d)},i.fromPartialEntry=i.fromEntry,i.fromMinimalEntry=i.fromEntry):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createEdgeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){var c=u.extremities(d);return s(e(d,u.getEdgeAttributes(d),c[0],c[1],u.getNodeAttributes(c[0]),u.getNodeAttributes(c[1]),u.isUndirected(d)))},i.fromEntry=function(u,d,c,h,g,v,_){return s(e(u,d,c,h,g,v,_))},i.fromPartialEntry=function(u,d,c,h){return s(e(u,d,c,h))},i.fromMinimalEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l,i.fromMinimalEntry=l),i}return wn.createNodeValueGetter=n,wn.createEdgeValueGetter=t,wn.createEdgeWeightGetter=function(e){return t(e,r)},wn}var mo;function Gf(){if(mo)return er;mo=1;var r=qa(),n=Us(),t=Hs().createEdgeWeightGetter,e=Symbol.for("nodejs.util.inspect.custom"),a={getEdgeWeight:"weight",keepDendrogram:!1,resolution:1};function i(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),g=r.getPointerArray(o.order+1),v=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new g(c),this.weights=new v(c),this.loops=new v(o.order),this.starts=new h(o.order+1),this.belongings=new g(o.order),this.dendrogram=[],this.mapping=null,this.counts=new g(o.order),this.unused=new g(o.order),this.totalWeights=new v(o.order);var _={},b,f=0,y=0,m=this;o.forEachNode(function(p){m.nodes[f]=p,_[p]=f,y+=o.undirectedDegreeWithoutSelfLoops(p),m.starts[f]=y,m.belongings[f]=f,m.counts[f]=1,f++}),o.forEachEdge(function(p,x,T,E,A,C,R){if(b=d(p,x,T,E,A,C,R),T=_[T],E=_[E],m.M+=b,T===E)m.totalWeights[T]+=b*2,m.loops[T]=b*2;else{m.totalWeights[T]+=b,m.totalWeights[E]+=b;var z=--m.starts[T],k=--m.starts[E];m.neighborhood[z]=E,m.neighborhood[k]=T,m.weights[z]=b,m.weights[k]=b}}),this.starts[f]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}i.prototype.isolate=function(o,l){var u=this.belongings[o];if(this.counts[u]===1)return u;var d=this.unused[--this.U],c=this.loops[o];return this.totalWeights[u]-=l+c,this.totalWeights[d]+=l+c,this.belongings[o]=d,this.counts[u]--,this.counts[d]++,d},i.prototype.move=function(o,l,u){var d=this.belongings[o],c=this.loops[o];this.totalWeights[d]-=l+c,this.totalWeights[u]+=l+c,this.belongings[o]=u;var h=this.counts[d]--===1;this.counts[u]++,h&&(this.unused[this.U++]=d)},i.prototype.computeNodeDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},i.prototype.expensiveIsolate=function(o){var l=this.computeNodeDegree(o);return this.isolate(o,l)},i.prototype.expensiveMove=function(o,l){var u=this.computeNodeDegree(o);this.move(o,u,l)},i.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,g,v,_,b,f,y,m,p;for(h=0,v=this.C;h<v;h++)f=this.belongings[h],f in l||(l[f]=d,o[d]={adj:{},totalWeights:this.totalWeights[f],internalWeights:0},d++),this.belongings[h]=l[f];var x,T;if(this.keepDendrogram){for(x=this.dendrogram[this.level],T=new(r.getPointerArray(d))(u),h=0;h<u;h++)T[h]=this.belongings[x[h]];this.dendrogram.push(T)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,v=this.C;h<v;h++)for(f=this.belongings[h],m=o[f],p=m.adj,m.internalWeights+=this.loops[h],g=this.starts[h],_=this.starts[h+1];g<_;g++){if(b=this.neighborhood[g],y=this.belongings[b],f===y){m.internalWeights+=this.weights[g];continue}y in p||(p[y]=0),p[y]+=this.weights[g]}for(this.C=d,b=0,f=0;f<d;f++){m=o[f],p=m.adj,f=+f,this.totalWeights[f]=m.totalWeights,this.loops[f]=m.internalWeights,this.counts[f]=1,this.starts[f]=b,this.belongings[f]=f;for(y in p)this.neighborhood[b]=+y,this.weights[b]=p[y],c++,b++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},i.prototype.modularity=function(){var o,l,u,d,c,h=0,g=this.M*2,v=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],v[o]+=this.loops[u],d=this.starts[u],c=this.starts[u+1];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(v[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=v[u]/g-Math.pow(this.totalWeights[u]/g,2)*this.resolution;return h},i.prototype.delta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-h*l*this.resolution/(2*c*c)},i.prototype.deltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-(h-l)*l*this.resolution/(2*c*c)},i.prototype.fastDelta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*h*this.resolution/(2*c)},i.prototype.fastDeltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*(h-l)*this.resolution/(2*c)},i.prototype.bounds=function(o){return[this.starts[o],this.starts[o+1]]},i.prototype.project=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},i.prototype.collect=function(o){arguments.length<1&&(o=this.level);var l={},u=this.keepDendrogram?this.dendrogram[o]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)l[this.nodes[d]]=u[d];return l},i.prototype.assign=function(o,l){arguments.length<2&&(l=this.level);var u=this.keepDendrogram?this.dendrogram[l]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)this.graph.setNodeAttribute(this.nodes[d],o,u[d])},i.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:i,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","loops","belongings","totalWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o};function s(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),g=r.getPointerArray(o.order+1),v=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new g(c),this.weights=new v(c),this.loops=new v(o.order),this.starts=new h(o.order+1),this.offsets=new h(o.order),this.belongings=new g(o.order),this.dendrogram=[],this.counts=new g(o.order),this.unused=new g(o.order),this.totalInWeights=new v(o.order),this.totalOutWeights=new v(o.order);var _={},b,f=0,y=0,m=this;o.forEachNode(function(p){m.nodes[f]=p,_[p]=f,y+=o.outDegreeWithoutSelfLoops(p),m.starts[f]=y,y+=o.inDegreeWithoutSelfLoops(p),m.offsets[f]=y,m.belongings[f]=f,m.counts[f]=1,f++}),o.forEachEdge(function(p,x,T,E,A,C,R){if(b=d(p,x,T,E,A,C,R),T=_[T],E=_[E],m.M+=b,T===E)m.loops[T]+=b,m.totalInWeights[T]+=b,m.totalOutWeights[T]+=b;else{m.totalOutWeights[T]+=b,m.totalInWeights[E]+=b;var z=--m.starts[T],k=--m.offsets[E];m.neighborhood[z]=E,m.neighborhood[k]=T,m.weights[z]=b,m.weights[k]=b}}),this.starts[f]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}return s.prototype.bounds=i.prototype.bounds,s.prototype.inBounds=function(o){return[this.offsets[o],this.starts[o+1]]},s.prototype.outBounds=function(o){return[this.starts[o],this.offsets[o]]},s.prototype.project=i.prototype.project,s.prototype.projectIn=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.offsets[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},s.prototype.projectOut=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.offsets[d])).map(function(c){return o.nodes[c]})}),l},s.prototype.isolate=function(o,l,u){var d=this.belongings[o];if(this.counts[d]===1)return d;var c=this.unused[--this.U],h=this.loops[o];return this.totalInWeights[d]-=l+h,this.totalInWeights[c]+=l+h,this.totalOutWeights[d]-=u+h,this.totalOutWeights[c]+=u+h,this.belongings[o]=c,this.counts[d]--,this.counts[c]++,c},s.prototype.move=function(o,l,u,d){var c=this.belongings[o],h=this.loops[o];this.totalInWeights[c]-=l+h,this.totalInWeights[d]+=l+h,this.totalOutWeights[c]-=u+h,this.totalOutWeights[d]+=u+h,this.belongings[o]=d;var g=this.counts[c]--===1;this.counts[d]++,g&&(this.unused[this.U++]=c)},s.prototype.computeNodeInDegree=function(o){var l,u,d,c=0;for(l=this.offsets[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.computeNodeOutDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.offsets[o];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.expensiveMove=function(o,l){var u=this.computeNodeInDegree(o),d=this.computeNodeOutDegree(o);this.move(o,u,d,l)},s.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,g,v,_,b,f,y,m,p,x,T,E,A;for(h=0,v=this.C;h<v;h++)f=this.belongings[h],f in l||(l[f]=d,o[d]={inAdj:{},outAdj:{},totalInWeights:this.totalInWeights[f],totalOutWeights:this.totalOutWeights[f],internalWeights:0},d++),this.belongings[h]=l[f];var C,R;if(this.keepDendrogram){for(C=this.dendrogram[this.level],R=new(r.getPointerArray(d))(u),h=0;h<u;h++)R[h]=this.belongings[C[h]];this.dendrogram.push(R)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,v=this.C;h<v;h++)for(f=this.belongings[h],p=this.offsets[h],m=o[f],E=m.inAdj,A=m.outAdj,m.internalWeights+=this.loops[h],g=this.starts[h],_=this.starts[h+1];g<_;g++){if(b=this.neighborhood[g],y=this.belongings[b],x=g<p,T=x?A:E,f===y){x&&(m.internalWeights+=this.weights[g]);continue}y in T||(T[y]=0),T[y]+=this.weights[g]}for(this.C=d,b=0,f=0;f<d;f++){m=o[f],E=m.inAdj,A=m.outAdj,f=+f,this.totalInWeights[f]=m.totalInWeights,this.totalOutWeights[f]=m.totalOutWeights,this.loops[f]=m.internalWeights,this.counts[f]=1,this.starts[f]=b,this.belongings[f]=f;for(y in A)this.neighborhood[b]=+y,this.weights[b]=A[y],c++,b++;this.offsets[f]=b;for(y in E)this.neighborhood[b]=+y,this.weights[b]=E[y],c++,b++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},s.prototype.modularity=function(){var o,l,u,d,c,h=0,g=this.M,v=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],v[o]+=this.loops[u],d=this.starts[u],c=this.offsets[u];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(v[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=v[u]/g-this.totalInWeights[u]*this.totalOutWeights[u]/Math.pow(g,2)*this.resolution;return h},s.prototype.delta=function(o,l,u,d,c){var h=this.M,g=this.totalInWeights[c],v=this.totalOutWeights[c],_=this.loops[o];return l+=_,u+=_,d/h-(u*g+l*v)*this.resolution/(h*h)},s.prototype.deltaWithOwnCommunity=function(o,l,u,d,c){var h=this.M,g=this.totalInWeights[c],v=this.totalOutWeights[c],_=this.loops[o];return l+=_,u+=_,d/h-(u*(g-l)+l*(v-u))*this.resolution/(h*h)},s.prototype.collect=i.prototype.collect,s.prototype.assign=i.prototype.assign,s.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:s,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","offsets","loops","belongings","totalInWeights","totalOutWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o},er.UndirectedLouvainIndex=i,er.DirectedLouvainIndex=s,er}var Yr,bo;function zf(){if(bo)return Yr;bo=1;var r=Us(),n=mr(),t=Pf(),e=If(),a=Ff(),i=Nf().createRandomIndex,s=Gf(),o=s.UndirectedLouvainIndex,l=s.DirectedLouvainIndex,u={nodeCommunityAttribute:"community",getEdgeWeight:"weight",fastLocalMoves:!0,randomWalk:!0,resolution:1,rng:Math.random};function d(f,y,m){var p=f.get(y);typeof p>"u"&&(p=0),p+=m,f.set(y,p)}var c=1e-10;function h(f,y,m,p,x){return Math.abs(p-x)<c?f===y?!1:m>f:p>x}function g(f,y,m){var p=new o(y,{getEdgeWeight:m.getEdgeWeight,keepDendrogram:f,resolution:m.resolution}),x=i(m.rng),T=!0,E=!0,A,C,R=new e(Float64Array,p.C),z,k,S,N,M,I,w,P,L,W,H,j,U,q,Z,ce,pe=0,Ee=0,Ie=[],se,te;for(m.fastLocalMoves&&(z=new a(p.C));T;){if(W=p.C,T=!1,E=!0,m.fastLocalMoves){for(te=0,I=m.randomWalk?x(W):0,w=0;w<W;w++,I++)P=I%W,z.enqueue(P);for(;z.size!==0;){for(P=z.dequeue(),Ee++,H=0,R.clear(),A=p.belongings[P],k=p.starts[P],S=p.starts[P+1];k<S;k++)L=p.neighborhood[k],N=p.weights[k],C=p.belongings[L],H+=N,d(R,C,N);for(q=p.fastDeltaWithOwnCommunity(P,H,R.get(A)||0,A),U=A,M=0;M<R.size;M++)C=R.dense[M],C!==A&&(j=R.vals[M],pe++,ce=p.fastDelta(P,H,j,C),Z=h(U,A,C,ce,q),Z&&(q=ce,U=C));if(q<0){if(U=p.isolate(P,H),U===A)continue}else{if(U===A)continue;p.move(P,H,U)}for(T=!0,te++,k=p.starts[P],S=p.starts[P+1];k<S;k++)L=p.neighborhood[k],C=p.belongings[L],C!==U&&z.enqueue(L)}Ie.push(te)}else for(se=[],Ie.push(se);E;){for(E=!1,te=0,I=m.randomWalk?x(W):0,w=0;w<W;w++,I++){for(P=I%W,Ee++,H=0,R.clear(),A=p.belongings[P],k=p.starts[P],S=p.starts[P+1];k<S;k++)L=p.neighborhood[k],N=p.weights[k],C=p.belongings[L],H+=N,d(R,C,N);for(q=p.fastDeltaWithOwnCommunity(P,H,R.get(A)||0,A),U=A,M=0;M<R.size;M++)C=R.dense[M],C!==A&&(j=R.vals[M],pe++,ce=p.fastDelta(P,H,j,C),Z=h(U,A,C,ce,q),Z&&(q=ce,U=C));if(q<0){if(U=p.isolate(P,H),U===A)continue}else{if(U===A)continue;p.move(P,H,U)}E=!0,te++}se.push(te),T=E||T}T&&p.zoomOut()}var ne={index:p,deltaComputations:pe,nodesVisited:Ee,moves:Ie};return ne}function v(f,y,m){var p=new l(y,{getEdgeWeight:m.getEdgeWeight,keepDendrogram:f,resolution:m.resolution}),x=i(m.rng),T=!0,E=!0,A,C,R=new e(Float64Array,p.C),z,k,S,N,M,I,w,P,L,W,H,j,U,q,Z,ce,pe,Ee,Ie,se=0,te=0,ne=[],Ue,O;for(m.fastLocalMoves&&(z=new a(p.C));T;){if(j=p.C,T=!1,E=!0,m.fastLocalMoves){for(O=0,P=m.randomWalk?x(j):0,L=0;L<j;L++,P++)W=P%j,z.enqueue(W);for(;z.size!==0;){for(W=z.dequeue(),te++,U=0,q=0,R.clear(),A=p.belongings[W],k=p.starts[W],S=p.starts[W+1],N=p.offsets[W];k<S;k++)M=k<N,H=p.neighborhood[k],I=p.weights[k],C=p.belongings[H],M?q+=I:U+=I,d(R,C,I);for(pe=p.deltaWithOwnCommunity(W,U,q,R.get(A)||0,A),ce=A,w=0;w<R.size;w++)C=R.dense[w],C!==A&&(Z=R.vals[w],se++,Ie=p.delta(W,U,q,Z,C),Ee=h(ce,A,C,Ie,pe),Ee&&(pe=Ie,ce=C));if(pe<0){if(ce=p.isolate(W,U,q),ce===A)continue}else{if(ce===A)continue;p.move(W,U,q,ce)}for(T=!0,O++,k=p.starts[W],S=p.starts[W+1];k<S;k++)H=p.neighborhood[k],C=p.belongings[H],C!==ce&&z.enqueue(H)}ne.push(O)}else for(Ue=[],ne.push(Ue);E;){for(E=!1,O=0,P=m.randomWalk?x(j):0,L=0;L<j;L++,P++){for(W=P%j,te++,U=0,q=0,R.clear(),A=p.belongings[W],k=p.starts[W],S=p.starts[W+1],N=p.offsets[W];k<S;k++)M=k<N,H=p.neighborhood[k],I=p.weights[k],C=p.belongings[H],M?q+=I:U+=I,d(R,C,I);for(pe=p.deltaWithOwnCommunity(W,U,q,R.get(A)||0,A),ce=A,w=0;w<R.size;w++)C=R.dense[w],C!==A&&(Z=R.vals[w],se++,Ie=p.delta(W,U,q,Z,C),Ee=h(ce,A,C,Ie,pe),Ee&&(pe=Ie,ce=C));if(pe<0){if(ce=p.isolate(W,U,q),ce===A)continue}else{if(ce===A)continue;p.move(W,U,q,ce)}E=!0,O++}Ue.push(O),T=E||T}T&&p.zoomOut()}var X={index:p,deltaComputations:se,nodesVisited:te,moves:ne};return X}function _(f,y,m,p){if(!n(m))throw new Error("graphology-communities-louvain: the given graph is not a valid graphology instance.");var x=t(m);if(x==="mixed")throw new Error("graphology-communities-louvain: cannot run the algorithm on a true mixed graph.");p=r(p,u);var T=0;if(m.size===0){if(f){m.forEachNode(function(k){m.setNodeAttribute(k,p.nodeCommunityAttribute,T++)});return}var E={};return m.forEachNode(function(k){E[k]=T++}),y?{communities:E,count:m.order,deltaComputations:0,dendrogram:null,level:0,modularity:NaN,moves:null,nodesVisited:0,resolution:p.resolution}:E}var A=x==="undirected"?g:v,C=A(y,m,p),R=C.index;if(!y){if(f){R.assign(p.nodeCommunityAttribute);return}return R.collect()}var z={count:R.C,deltaComputations:C.deltaComputations,dendrogram:R.dendrogram,level:R.level,modularity:R.modularity(),moves:C.moves,nodesVisited:C.nodesVisited,resolution:p.resolution};return f?(R.assign(p.nodeCommunityAttribute),z):(z.communities=R.collect(),z)}var b=_.bind(null,!1,!1);return b.assign=_.bind(null,!0,!1),b.detailed=_.bind(null,!1,!0),b.defaults=u,Yr=b,Yr}var Mf=zf();const Wf=Ea(Mf);var Kr,yo;function Bf(){if(yo)return Kr;yo=1;var r=0,n=1,t=2,e=3,a=4,i=5,s=6,o=7,l=8,u=9,d=0,c=1,h=2,g=0,v=1,_=2,b=3,f=4,y=5,m=6,p=7,x=8,T=3,E=10,A=3,C=9,R=10;return Kr=function(k,S,N){var M,I,w,P,L,W,H,j,U,q,Z=S.length,ce=N.length,pe=k.adjustSizes,Ee=k.barnesHutTheta*k.barnesHutTheta,Ie,se,te,ne,Ue,O,X,B=[];for(w=0;w<Z;w+=E)S[w+a]=S[w+t],S[w+i]=S[w+e],S[w+t]=0,S[w+e]=0;if(k.outboundAttractionDistribution){for(Ie=0,w=0;w<Z;w+=E)Ie+=S[w+s];Ie/=Z/E}if(k.barnesHutOptimize){var ge=1/0,he=-1/0,xe=1/0,ve=-1/0,Fe,Be,je;for(w=0;w<Z;w+=E)ge=Math.min(ge,S[w+r]),he=Math.max(he,S[w+r]),xe=Math.min(xe,S[w+n]),ve=Math.max(ve,S[w+n]);var de=he-ge,We=ve-xe;for(de>We?(xe-=(de-We)/2,ve=xe+de):(ge-=(We-de)/2,he=ge+We),B[0+g]=-1,B[0+v]=(ge+he)/2,B[0+_]=(xe+ve)/2,B[0+b]=Math.max(he-ge,ve-xe),B[0+f]=-1,B[0+y]=-1,B[0+m]=0,B[0+p]=0,B[0+x]=0,M=1,w=0;w<Z;w+=E)for(I=0,je=T;;)if(B[I+y]>=0){S[w+r]<B[I+v]?S[w+n]<B[I+_]?Fe=B[I+y]:Fe=B[I+y]+C:S[w+n]<B[I+_]?Fe=B[I+y]+C*2:Fe=B[I+y]+C*3,B[I+p]=(B[I+p]*B[I+m]+S[w+r]*S[w+s])/(B[I+m]+S[w+s]),B[I+x]=(B[I+x]*B[I+m]+S[w+n]*S[w+s])/(B[I+m]+S[w+s]),B[I+m]+=S[w+s],I=Fe;continue}else if(B[I+g]<0){B[I+g]=w;break}else{if(B[I+y]=M*C,j=B[I+b]/2,U=B[I+y],B[U+g]=-1,B[U+v]=B[I+v]-j,B[U+_]=B[I+_]-j,B[U+b]=j,B[U+f]=U+C,B[U+y]=-1,B[U+m]=0,B[U+p]=0,B[U+x]=0,U+=C,B[U+g]=-1,B[U+v]=B[I+v]-j,B[U+_]=B[I+_]+j,B[U+b]=j,B[U+f]=U+C,B[U+y]=-1,B[U+m]=0,B[U+p]=0,B[U+x]=0,U+=C,B[U+g]=-1,B[U+v]=B[I+v]+j,B[U+_]=B[I+_]-j,B[U+b]=j,B[U+f]=U+C,B[U+y]=-1,B[U+m]=0,B[U+p]=0,B[U+x]=0,U+=C,B[U+g]=-1,B[U+v]=B[I+v]+j,B[U+_]=B[I+_]+j,B[U+b]=j,B[U+f]=B[I+f],B[U+y]=-1,B[U+m]=0,B[U+p]=0,B[U+x]=0,M+=4,S[B[I+g]+r]<B[I+v]?S[B[I+g]+n]<B[I+_]?Fe=B[I+y]:Fe=B[I+y]+C:S[B[I+g]+n]<B[I+_]?Fe=B[I+y]+C*2:Fe=B[I+y]+C*3,B[I+m]=S[B[I+g]+s],B[I+p]=S[B[I+g]+r],B[I+x]=S[B[I+g]+n],B[Fe+g]=B[I+g],B[I+g]=-1,S[w+r]<B[I+v]?S[w+n]<B[I+_]?Be=B[I+y]:Be=B[I+y]+C:S[w+n]<B[I+_]?Be=B[I+y]+C*2:Be=B[I+y]+C*3,Fe===Be)if(je--){I=Fe;continue}else{je=T;break}B[Be+g]=w;break}}if(k.barnesHutOptimize)for(se=k.scalingRatio,w=0;w<Z;w+=E)for(I=0;;)if(B[I+y]>=0)if(O=Math.pow(S[w+r]-B[I+p],2)+Math.pow(S[w+n]-B[I+x],2),q=B[I+b],4*q*q/O<Ee){if(te=S[w+r]-B[I+p],ne=S[w+n]-B[I+x],pe===!0?O>0?(X=se*S[w+s]*B[I+m]/O,S[w+t]+=te*X,S[w+e]+=ne*X):O<0&&(X=-se*S[w+s]*B[I+m]/Math.sqrt(O),S[w+t]+=te*X,S[w+e]+=ne*X):O>0&&(X=se*S[w+s]*B[I+m]/O,S[w+t]+=te*X,S[w+e]+=ne*X),I=B[I+f],I<0)break;continue}else{I=B[I+y];continue}else{if(W=B[I+g],W>=0&&W!==w&&(te=S[w+r]-S[W+r],ne=S[w+n]-S[W+n],O=te*te+ne*ne,pe===!0?O>0?(X=se*S[w+s]*S[W+s]/O,S[w+t]+=te*X,S[w+e]+=ne*X):O<0&&(X=-se*S[w+s]*S[W+s]/Math.sqrt(O),S[w+t]+=te*X,S[w+e]+=ne*X):O>0&&(X=se*S[w+s]*S[W+s]/O,S[w+t]+=te*X,S[w+e]+=ne*X)),I=B[I+f],I<0)break;continue}else for(se=k.scalingRatio,P=0;P<Z;P+=E)for(L=0;L<P;L+=E)te=S[P+r]-S[L+r],ne=S[P+n]-S[L+n],pe===!0?(O=Math.sqrt(te*te+ne*ne)-S[P+l]-S[L+l],O>0?(X=se*S[P+s]*S[L+s]/O/O,S[P+t]+=te*X,S[P+e]+=ne*X,S[L+t]-=te*X,S[L+e]-=ne*X):O<0&&(X=100*se*S[P+s]*S[L+s],S[P+t]+=te*X,S[P+e]+=ne*X,S[L+t]-=te*X,S[L+e]-=ne*X)):(O=Math.sqrt(te*te+ne*ne),O>0&&(X=se*S[P+s]*S[L+s]/O/O,S[P+t]+=te*X,S[P+e]+=ne*X,S[L+t]-=te*X,S[L+e]-=ne*X));for(U=k.gravity/k.scalingRatio,se=k.scalingRatio,w=0;w<Z;w+=E)X=0,te=S[w+r],ne=S[w+n],O=Math.sqrt(Math.pow(te,2)+Math.pow(ne,2)),k.strongGravityMode?O>0&&(X=se*S[w+s]*U):O>0&&(X=se*S[w+s]*U/O),S[w+t]-=te*X,S[w+e]-=ne*X;for(se=1*(k.outboundAttractionDistribution?Ie:1),H=0;H<ce;H+=A)P=N[H+d],L=N[H+c],j=N[H+h],Ue=Math.pow(j,k.edgeWeightInfluence),te=S[P+r]-S[L+r],ne=S[P+n]-S[L+n],pe===!0?(O=Math.sqrt(te*te+ne*ne)-S[P+l]-S[L+l],k.linLogMode?k.outboundAttractionDistribution?O>0&&(X=-se*Ue*Math.log(1+O)/O/S[P+s]):O>0&&(X=-se*Ue*Math.log(1+O)/O):k.outboundAttractionDistribution?O>0&&(X=-se*Ue/S[P+s]):O>0&&(X=-se*Ue)):(O=Math.sqrt(Math.pow(te,2)+Math.pow(ne,2)),k.linLogMode?k.outboundAttractionDistribution?O>0&&(X=-se*Ue*Math.log(1+O)/O/S[P+s]):O>0&&(X=-se*Ue*Math.log(1+O)/O):k.outboundAttractionDistribution?(O=1,X=-se*Ue/S[P+s]):(O=1,X=-se*Ue)),O>0&&(S[P+t]+=te*X,S[P+e]+=ne*X,S[L+t]-=te*X,S[L+e]-=ne*X);var fe,we,ye,me,re,Ne;if(pe===!0)for(w=0;w<Z;w+=E)S[w+u]!==1&&(fe=Math.sqrt(Math.pow(S[w+t],2)+Math.pow(S[w+e],2)),fe>R&&(S[w+t]=S[w+t]*R/fe,S[w+e]=S[w+e]*R/fe),we=S[w+s]*Math.sqrt((S[w+a]-S[w+t])*(S[w+a]-S[w+t])+(S[w+i]-S[w+e])*(S[w+i]-S[w+e])),ye=Math.sqrt((S[w+a]+S[w+t])*(S[w+a]+S[w+t])+(S[w+i]+S[w+e])*(S[w+i]+S[w+e]))/2,me=.1*Math.log(1+ye)/(1+Math.sqrt(we)),re=S[w+r]+S[w+t]*(me/k.slowDown),S[w+r]=re,Ne=S[w+n]+S[w+e]*(me/k.slowDown),S[w+n]=Ne);else for(w=0;w<Z;w+=E)S[w+u]!==1&&(we=S[w+s]*Math.sqrt((S[w+a]-S[w+t])*(S[w+a]-S[w+t])+(S[w+i]-S[w+e])*(S[w+i]-S[w+e])),ye=Math.sqrt((S[w+a]+S[w+t])*(S[w+a]+S[w+t])+(S[w+i]+S[w+e])*(S[w+i]+S[w+e]))/2,me=S[w+o]*Math.log(1+ye)/(1+Math.sqrt(we)),S[w+o]=Math.min(1,Math.sqrt(me*(Math.pow(S[w+t],2)+Math.pow(S[w+e],2))/(1+Math.sqrt(we)))),re=S[w+r]+S[w+t]*(me/k.slowDown),S[w+r]=re,Ne=S[w+n]+S[w+e]*(me/k.slowDown),S[w+n]=Ne);return{}},Kr}var St={},xo;function Of(){if(xo)return St;xo=1;var r=10,n=3;return St.assign=function(t){t=t||{};var e=Array.prototype.slice.call(arguments).slice(1),a,i,s;for(a=0,s=e.length;a<s;a++)if(e[a])for(i in e[a])t[i]=e[a][i];return t},St.validateSettings=function(t){return"linLogMode"in t&&typeof t.linLogMode!="boolean"?{message:"the `linLogMode` setting should be a boolean."}:"outboundAttractionDistribution"in t&&typeof t.outboundAttractionDistribution!="boolean"?{message:"the `outboundAttractionDistribution` setting should be a boolean."}:"adjustSizes"in t&&typeof t.adjustSizes!="boolean"?{message:"the `adjustSizes` setting should be a boolean."}:"edgeWeightInfluence"in t&&typeof t.edgeWeightInfluence!="number"?{message:"the `edgeWeightInfluence` setting should be a number."}:"scalingRatio"in t&&!(typeof t.scalingRatio=="number"&&t.scalingRatio>=0)?{message:"the `scalingRatio` setting should be a number >= 0."}:"strongGravityMode"in t&&typeof t.strongGravityMode!="boolean"?{message:"the `strongGravityMode` setting should be a boolean."}:"gravity"in t&&!(typeof t.gravity=="number"&&t.gravity>=0)?{message:"the `gravity` setting should be a number >= 0."}:"slowDown"in t&&!(typeof t.slowDown=="number"||t.slowDown>=0)?{message:"the `slowDown` setting should be a number >= 0."}:"barnesHutOptimize"in t&&typeof t.barnesHutOptimize!="boolean"?{message:"the `barnesHutOptimize` setting should be a boolean."}:"barnesHutTheta"in t&&!(typeof t.barnesHutTheta=="number"&&t.barnesHutTheta>=0)?{message:"the `barnesHutTheta` setting should be a number >= 0."}:null},St.graphToByteArrays=function(t,e){var a=t.order,i=t.size,s={},o,l=new Float32Array(a*r),u=new Float32Array(i*n);return o=0,t.forEachNode(function(d,c){s[d]=o,l[o]=c.x,l[o+1]=c.y,l[o+2]=0,l[o+3]=0,l[o+4]=0,l[o+5]=0,l[o+6]=1,l[o+7]=1,l[o+8]=c.size||1,l[o+9]=c.fixed?1:0,o+=r}),o=0,t.forEachEdge(function(d,c,h,g,v,_,b){var f=s[h],y=s[g],m=e(d,c,h,g,v,_,b);l[f+6]+=m,l[y+6]+=m,u[o]=f,u[o+1]=y,u[o+2]=m,o+=n}),{nodes:l,edges:u}},St.assignLayoutChanges=function(t,e,a){var i=0;t.updateEachNodeAttributes(function(s,o){return o.x=e[i],o.y=e[i+1],i+=r,a?a(s,o):o})},St.readGraphPositions=function(t,e){var a=0;t.forEachNode(function(i,s){e[a]=s.x,e[a+1]=s.y,a+=r})},St.collectLayoutChanges=function(t,e,a){for(var i=t.nodes(),s={},o=0,l=0,u=e.length;o<u;o+=r){if(a){var d=Object.assign({},t.getNodeAttributes(i[l]));d.x=e[o],d.y=e[o+1],d=a(i[l],d),s[i[l]]={x:d.x,y:d.y}}else s[i[l]]={x:e[o],y:e[o+1]};l++}return s},St.createWorker=function(e){var a=window.URL||window.webkitURL,i=e.toString(),s=a.createObjectURL(new Blob(["("+i+").call(this);"],{type:"text/javascript"})),o=new Worker(s);return a.revokeObjectURL(s),o},St}var Zr,_o;function Uf(){return _o||(_o=1,Zr={linLogMode:!1,outboundAttractionDistribution:!1,adjustSizes:!1,edgeWeightInfluence:1,scalingRatio:1,strongGravityMode:!1,gravity:1,slowDown:1,barnesHutOptimize:!1,barnesHutTheta:.5}),Zr}var Qr,To;function jf(){if(To)return Qr;To=1;var r=mr(),n=Hs().createEdgeWeightGetter,t=Bf(),e=Of(),a=Uf();function i(l,u,d){if(!r(u))throw new Error("graphology-layout-forceatlas2: the given graph is not a valid graphology instance.");typeof d=="number"&&(d={iterations:d});var c=d.iterations;if(typeof c!="number")throw new Error("graphology-layout-forceatlas2: invalid number of iterations.");if(c<=0)throw new Error("graphology-layout-forceatlas2: you should provide a positive number of iterations.");var h=n("getEdgeWeight"in d?d.getEdgeWeight:"weight").fromEntry,g=typeof d.outputReducer=="function"?d.outputReducer:null,v=e.assign({},a,d.settings),_=e.validateSettings(v);if(_)throw new Error("graphology-layout-forceatlas2: "+_.message);var b=e.graphToByteArrays(u,h),f;for(f=0;f<c;f++)t(v,b.nodes,b.edges);if(l){e.assignLayoutChanges(u,b.nodes,g);return}return e.collectLayoutChanges(u,b.nodes)}function s(l){var u=typeof l=="number"?l:l.order;return{barnesHutOptimize:u>2e3,strongGravityMode:!0,gravity:.05,scalingRatio:10,slowDown:1+Math.log(u)}}var o=i.bind(null,!1);return o.assign=i.bind(null,!0),o.inferSettings=s,Qr=o,Qr}var Hf=jf();const $f=Ea(Hf);function $s(r){let n=2166136261;for(let t=0;t<r.length;t+=1)n^=r.charCodeAt(t),n=Math.imul(n,16777619);return(n>>>0)/4294967295}function Jr(r,n=14){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function Vf(r,n){if(n.length<2)return!1;const t=new Map;for(const i of r)i.domain_id&&t.set(i.domain_id,(t.get(i.domain_id)??0)+1);if(t.size<2)return!1;let e=0,a=0;for(const i of t.values())i>=3&&(e+=1),i<=1&&(a+=1);return e<2?!1:a<=Math.max(4,Math.floor(t.size*.4))}function qf(r,n,t){const e=new Map;for(const d of n)e.set(d.id,d);const a=[],i=[];for(const d of n)r.hasNode(d.id)&&(r.degree(d.id)>0?a.push(d.id):i.push(d.id));const s={},o={},l=[];if(Vf(n.map(d=>({domain_id:d.domainId??null})),t)){const d=new Map,c=new Map;t.forEach((v,_)=>{d.set(v.id,_%6),c.set(v.id,v.name)});const h=new Map;for(const v of n){if(!r.hasNode(v.id))continue;const _=v.domainId&&c.has(v.domainId)?v.domainId:"unassigned",b=d.get(_)??5;s[v.id]=_,o[v.id]=b,h.set(_,(h.get(_)??0)+1)}return[...h.entries()].sort((v,_)=>_[1]-v[1]).forEach(([v,_],b)=>{l.push({id:v,label:v==="unassigned"?"未归类概念":c.get(v)??v,paletteIdx:d.get(v)??b%6,count:_,source:"domain",isIsolatedGroup:!1})}),{communities:l,nodeCommunityId:s,nodePaletteIdx:o,connectedCount:a.length,isolatedCount:i.length}}if(a.length>0){const d=new Set(a),c=new Pe({type:"undirected",multi:!1});for(const m of a)c.addNode(m);r.forEachEdge((m,p,x,T)=>{d.has(x)&&d.has(T)&&x!==T&&(c.hasEdge(x,T)||c.addEdge(x,T))});let h={};if(c.size>0)try{h=Wf(c,{resolution:.9,randomWalk:!1})}catch{h={}}const g=new Map;for(const m of a){const p=h[m]??0,x=g.get(p)??[];x.push(m),g.set(p,x)}const v=[...g.entries()].sort((m,p)=>p[1].length-m[1].length),_=v.length>10,b=new Map;let f=0;for(const[,m]of v)if(_&&(m.length<=4||f>=10)){const p=e.get(m[0]),x=p?.sourceGraphId||"misc",T=p?.sourceGraphTitle,E=`louvain-micro-${x}`,A=b.get(E);A?A.members.push(...m):b.set(E,{members:[...m],fallbackLabel:T?`${Jr(T,11)} · 关联片段`:"关联微簇"})}else{const p=`louvain-${f}`;f+=1,b.set(p,{members:[...m]})}[...b.entries()].sort((m,p)=>p[1].members.length-m[1].members.length).forEach(([m,p],x)=>{const T=x%6;let E=p.fallbackLabel||`主题簇 ${x+1}`;if(!p.fallbackLabel){let A=-1;for(const C of p.members){const R=e.get(C),z=r.degree(C)*3+(R?.mentions??1);z>A&&R?.label&&(A=z,E=`${Jr(R.label,12)} 簇`)}}for(const A of p.members)s[A]=m,o[A]=T;l.push({id:m,label:E,paletteIdx:T,count:p.members.length,source:"louvain",isIsolatedGroup:!1})})}if(i.length>0){const d=new Map;for(const g of i){const v=e.get(g),_=v?.sourceGraphId||"unassigned",b=v?.sourceGraphTitle?`${Jr(v.sourceGraphTitle,12)} · 待连线`:"待连线概念",f=d.get(_);f?f.members.push(g):d.set(_,{title:b,members:[g]})}const c=[...d.entries()].sort((g,v)=>v[1].members.length-g[1].members.length),h=l.length;c.forEach(([g,v],_)=>{const b=`isolated-${g}`,f=(h+_)%6;for(const y of v.members)s[y]=b,o[y]=f;l.push({id:b,label:v.title,paletteIdx:f,count:v.members.length,source:"isolated",isIsolatedGroup:!0})})}return{communities:l,nodeCommunityId:s,nodePaletteIdx:o,connectedCount:a.length,isolatedCount:i.length}}function Xf(r,n,t,e=10){if(n.length<2)return;const a=n.reduce((i,s)=>Math.max(i,2*(t.get(s)??6)),1);for(let i=0;i<e;i+=1){let s=!1;const o=new Map;for(const l of n){const u=r.get(l),d=t.get(l)??6,c=Math.floor(u.x/a),h=Math.floor(u.y/a);for(let _=c-1;_<=c+1;_+=1){const b=o.get(_);if(b)for(let f=h-1;f<=h+1;f+=1){const y=b.get(f);if(y)for(const m of y){const p=r.get(m),x=t.get(m)??6,T=d+x;let E=p.x-u.x,A=p.y-u.y,C=E*E+A*A;if(C>=T*T)continue;if(s=!0,C<1e-6){const N=$s(`${l}:${m}`)*Math.PI*2;E=Math.cos(N)*.1,A=Math.sin(N)*.1,C=E*E+A*A}const R=Math.sqrt(C),z=(T-R)*.48,k=E/R,S=A/R;u.x-=k*z,u.y-=S*z,p.x+=k*z,p.y+=S*z}}}let g=o.get(c);g||o.set(c,g=new Map);const v=g.get(h);v?v.push(l):g.set(h,[l])}if(!s)break}}function So(r,n){const t=r.nodes();if(t.length===0)return 100;if(t.length===1)return r.setNodeAttribute(t[0],"x",0),r.setNodeAttribute(t[0],"y",0),60;const e=new Set,a=[],i=[];for(const m of t){if(e.has(m))continue;if(r.degree(m)===0){e.add(m),i.push(m);continue}const p=[],x=[m];e.add(m);for(let T=0;T<x.length;T+=1){const E=x[T];p.push(E);for(const A of r.neighbors(E))e.has(A)||(e.add(A),x.push(A))}a.push(p)}a.sort((m,p)=>p.length-m.length);const s=[],o=new Map,l=Math.PI*(3-Math.sqrt(5));let u=0,d=0,c=0,h=0,g=0;for(const m of a){const p=new Map,x=new Map;if(m.length===2)p.set(m[0],{x:-12,y:0}),p.set(m[1],{x:12,y:0});else{const S=new Pe({type:"undirected",multi:!1}),N=new Map;for(const w of m){const P=n[w]||"default";N.has(P)||N.set(P,N.size)}const M=Math.max(1,N.size);m.forEach((w,P)=>{const L=r.degree(w),W=n[w]||"default",j=(N.get(W)??0)/M*Math.PI*2,U=10+Math.sqrt(P+1)*11,q=j+P*l*.35+$s(w)*.4;S.addNode(w,{x:Math.cos(q)*U,y:Math.sin(q)*U}),x.set(w,6.2+Math.min(8,Math.sqrt(L)*2.1))});for(const w of m)r.forEachNeighbor(w,P=>{w<P&&S.addEdge(w,P)});const I=m.length>=500?72:m.length>120?130:m.length>35?160:180;$f.assign(S,{iterations:I,settings:{gravity:m.length<=14?1.15:.72,scalingRatio:m.length<=14?12:15+Math.sqrt(m.length)*1.8,barnesHutOptimize:m.length>90,strongGravityMode:!1,slowDown:1.5,adjustSizes:!1,outboundAttractionDistribution:!0}}),S.forEachNode((w,P)=>{p.set(w,{x:Number.isFinite(P.x)?P.x:0,y:Number.isFinite(P.y)?P.y:0})}),Xf(p,m,x,m.length>100?8:14)}let T=0,E=0;for(const S of p.values())T+=S.x,E+=S.y;const A=T/m.length,C=E/m.length;let R=14;for(const S of p.values()){S.x-=A,S.y-=C;const N=Math.hypot(S.x,S.y)+9;N>R&&(R=N)}let z=0,k=0;if(a.length>=64&&s.length){(g===h||R>c)&&(c=R,d=u+c+16,h=Math.max(1,Math.floor(Math.PI/Math.asin((c+8)/d))),g=0);const S=g++*2*Math.PI/h+l;z=Math.cos(S)*d,k=Math.sin(S)*d}else if(s.length>0){const S=m.length<=2?12:16,N=s[0].radius,M=Math.max(18,Math.min(34,N*.14));let I=!1;for(let w=1;w<=4500;w+=1){const P=w*l+s.length*.37,L=R+S+Math.sqrt(w)*M,W=Math.cos(P)*L,H=Math.sin(P)*L;let j=!1;for(const U of s){const q=U.radius+R+S;if(Math.hypot(W-U.cx,H-U.cy)<q){j=!0;break}}if(!j){z=W,k=H,I=!0;break}}if(!I){let w=N;for(const W of s){const H=Math.hypot(W.cx,W.cy)+W.radius;H>w&&(w=H)}const P=s.length*l,L=w+R+S;z=Math.cos(P)*L,k=Math.sin(P)*L}}if(m.length===2&&(z!==0||k!==0)){const S=Math.atan2(k,z)+Math.PI/2;p.set(m[0],{x:Math.cos(S)*10,y:Math.sin(S)*10}),p.set(m[1],{x:-Math.cos(S)*10,y:-Math.sin(S)*10})}u=Math.max(u,Math.hypot(z,k)+R),s.push({cx:z,cy:k,radius:R});for(const[S,N]of p.entries())o.set(S,{x:z+N.x,y:k+N.y})}let v=0;if(o.size>0){let m=1/0,p=-1/0,x=1/0,T=-1/0;for(const C of o.values())C.x<m&&(m=C.x),C.x>p&&(p=C.x),C.y<x&&(x=C.y),C.y>T&&(T=C.y);const E=(m+p)/2,A=(x+T)/2;for(const C of o.values()){C.x-=E,C.y-=A;const R=Math.hypot(C.x,C.y);R>v&&(v=R)}}if(i.length>0){const m=new Map;for(const x of i){const T=n[x]||"isolated-unassigned",E=m.get(T)??[];E.push(x),m.set(T,E)}const p=[...m.entries()].sort((x,T)=>T[1].length-x[1].length);if(o.size===0){let x=0;for(const[,T]of p)for(const E of T){const A=14+Math.sqrt(x+1)*14,C=x*l;o.set(E,{x:Math.cos(C)*A,y:Math.sin(C)*A}),x+=1}}else{let x=Math.max(v+36,70),T=Math.floor(Math.PI*2*x/18),E=0;for(const[,A]of p){for(const C of A){E>=T&&(x+=18,T=Math.floor(Math.PI*2*x/18),E=0);const R=-Math.PI*.75+E++*Math.PI*2/T;o.set(C,{x:Math.cos(R)*x,y:Math.sin(R)*x})}E+=1}}}let _=1/0,b=-1/0,f=1/0,y=-1/0;for(const[m,p]of o.entries())r.setNodeAttribute(m,"x",p.x),r.setNodeAttribute(m,"y",p.y),p.x<_&&(_=p.x),p.x>b&&(b=p.x),p.y<f&&(f=p.y),p.y>y&&(y=p.y);return Number.isFinite(_)&&Number.isFinite(b)?Math.max(24,b-_,y-f):100}function Yf(r,n){const t=r.nodes(),e=[];return r.forEachEdge((a,i,s,o)=>e.push([s,o])),{ids:t,groups:t.map(a=>n[a]??""),edges:e}}function Eo(r,n,t){return!t||!Number.isFinite(t.span)||t.span<=0||!(t.positions instanceof Float64Array)||t.positions.length!==n.length*2||!t.positions.every(Number.isFinite)||n.length!==r.order||!n.every(e=>r.hasNode(e))?!1:(n.forEach((e,a)=>{r.setNodeAttribute(e,"x",t.positions[2*a]),r.setNodeAttribute(e,"y",t.positions[2*a+1])}),!0)}function wo(r,n){return typeof r=="number"?r:(Le(r)==="object"&&r!==null&&"attribute"in r,n)}function Kf(r){var n={},t=n.cornerRadius,e=n.rotation,a=wo(t,0),i=wo(e,0),s=`
`.concat(_s,`
float sdf_diamond(vec2 uv, float size, float cornerRadius, float rotation) {
  // Apply rotation if needed
  vec2 p = uv;
  if (rotation != 0.0) {
    p = rotate2D(rotation) * p;
  }

  // Diamond SDF - using rhombus formula from Inigo Quilez
  // https://iquilezles.org/articles/distfunctions2d/
  // For a diamond (square rotated 45°), b = (size, size)
  vec2 b = vec2(size, -size);
  p = abs(p);
  float h = clamp((dot(b, p) + b.y * b.y) / dot(b, b), 0.0, 1.0);
  p -= b * vec2(h, h - 1.0);
  float d = length(p) * sign(p.x);

  // Apply corner radius if specified
  if (cornerRadius > 0.0) {
    d = d + cornerRadius;
  }

  return d;
}
`);return{name:"diamond",glsl:s,uniforms:[{name:"u_cornerRadius",type:"float",value:a},{name:"u_rotation",type:"float",value:i}],inradiusFactor:Math.SQRT1_2}}function Zf(r){var n={},t=n.segments,e=t===void 0?16:t,a=`
// Compute control point from curvature
// Control point is placed perpendicular to the midpoint of source-target line
vec2 computeControlPoint(vec2 source, vec2 target, float curvature) {
  vec2 midpoint = 0.5 * (source + target);
  vec2 delta = target - source;
  // Perpendicular direction (rotated 90 degrees)
  vec2 perp = vec2(-delta.y, delta.x);
  float len = length(perp);
  if (len < 0.0001) return midpoint;
  perp = perp / len;
  // Offset by curvature * edge length
  return midpoint + perp * curvature * len;
}

// Position at parameter t ∈ [0, 1]
vec2 path_curved_position(float t, vec2 source, vec2 target) {
  float curvature = v_curvature;
  vec2 control = computeControlPoint(source, target, curvature);
  float u = 1.0 - t;
  return u * u * source + 2.0 * u * t * control + t * t * target;
}

// Derivative of quadratic Bezier (for efficient arc length computation)
vec2 path_curved_derivative(float t, vec2 source, vec2 target) {
  float curvature = v_curvature;
  vec2 control = computeControlPoint(source, target, curvature);
  // B'(t) = 2(1-t)(P1-P0) + 2t(P2-P1)
  return 2.0 * (1.0 - t) * (control - source) + 2.0 * t * (target - control);
}

// Approximate arc length using 5-point Gauss-Legendre quadrature
float path_curved_length(vec2 source, vec2 target) {
  // Gauss-Legendre 5-point weights and abscissae
  const float x1 = 0.9061798459, x2 = 0.5384693101;
  const float w1 = 0.2369268850, w2 = 0.4786286705, w3 = 0.5688888889;

  // Transform from [-1,1] to [0,1]: t = 0.5 * (x + 1)
  float t1a = 0.5 * (-x1 + 1.0), t1b = 0.5 * (x1 + 1.0);
  float t2a = 0.5 * (-x2 + 1.0), t2b = 0.5 * (x2 + 1.0);

  // Evaluate derivative magnitudes at sample points
  float d1a = length(path_curved_derivative(t1a, source, target));
  float d1b = length(path_curved_derivative(t1b, source, target));
  float d2a = length(path_curved_derivative(t2a, source, target));
  float d2b = length(path_curved_derivative(t2b, source, target));
  float d3 = length(path_curved_derivative(0.5, source, target));

  // Sum weighted samples (factor of 0.5 for interval transformation)
  return 0.5 * (w1 * (d1a + d1b) + w2 * (d2a + d2b) + w3 * d3);
}
`;return{name:"curved",segments:e,glsl:a,uniforms:[],attributes:[{name:"curvature",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{curvature:{type:"number",default:0}},spread:{variable:"curvature",compute:function(s,o,l){return(s-(o-1)/2)*l}}}}function Qf(r){var n=r??{},t=n.lengthRatio,e=t===void 0?5:t,a=n.widthRatio,i=a===void 0?4:a,s=n.margin,o=s===void 0?0:s,l=`
// Arrow SDF: triangle with base at x=0, tip at x=lengthRatio
// uv.x: 0 (base) to lengthRatio (tip), uv.y: [-halfW, +halfW]
// Returns signed distance (negative inside, positive outside)
float extremity_arrow(vec2 uv, float lengthRatio, float widthRatio) {
  float x = uv.x;
  float y = abs(uv.y);
  float halfW = widthRatio * 0.5;

  // Past the tip: euclidean distance to tip point
  if (x > lengthRatio) {
    return length(vec2(x - lengthRatio, y));
  }

  // Back edge: signed distance to x=0 line
  float backDist = -x;

  // Side edge: signed distance to sloped triangle edge
  float clampedX = max(0.0, x);
  float maxY = halfW * (1.0 - clampedX / lengthRatio);
  float sideDist = y - maxY;

  // Convex shape SDF = max of half-plane distances
  return max(backDist, sideDist);
}
`;return{name:"arrow",glsl:l,length:e,widthFactor:i,margin:o,uniforms:[],attributes:[]}}function ya(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function Jf(r){if(Array.isArray(r))return ya(r)}function eg(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function tg(r,n){if(r){if(typeof r=="string")return ya(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?ya(r,n):void 0}}function ng(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function rn(r){return Jf(r)||eg(r)||tg(r)||ng()}function hr(r){"@babel/helpers - typeof";return hr=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},hr(r)}function xa(r){return hr(r)==="object"&&r!==null&&"attribute"in r}function Vs(r){return typeof r=="string"}function lr(r){return hr(r)==="object"&&r!==null&&"attribute"in r}function rg(r){var n=r.filter(function(b){return b.fill}).length,t=Oe(n||1),e=r.flatMap(function(b,f){if(b.fill)return[];var y=b.size,m=b.mode,p=m==="pixels",x;return lr(y)?x="v_borderSize_".concat(f+1):x=Oe(typeof y=="number"?y:0),p?["  float borderSize_".concat(f+1," = ").concat(x," * context.pixelToUV;")]:["  float borderSize_".concat(f+1," = context.shapeHalfSize * ").concat(x,";")]}).join(`
`),a=r.flatMap(function(b,f){return b.fill?[]:["borderSize_".concat(f+1)]}).join(" + "),i=a||"0.0",s=r.flatMap(function(b,f){return b.fill?["  float borderSize_".concat(f+1," = fillBorderSize;")]:[]}).join(`
`),o=r.map(function(b,f){return"  float boundary_".concat(f+1," = boundary_").concat(f," - borderSize_").concat(f+1,";")}).join(`
`),l=r.map(function(b,f){var y=b.color;return xa(y)?"  vec4 borderColor_".concat(f+1," = v_borderColor_").concat(f+1,";"):"  vec4 borderColor_".concat(f+1," = u_borderColor_").concat(f+1,";")}).join(`
`),u=r.map(function(b,f){return"  borderColor_".concat(f+1,`.a *= bias;
  if (borderSize_`).concat(f+1," <= 2.0 * context.aaWidth) { borderColor_").concat(f+1," = ").concat(f===0?"borderColor_1":"borderColor_".concat(f),"; }")}).join(`
`),d=r.map(function(b,f){return f===0?`if (context.sdf > boundary_1) {
    color = borderColor_1;
  } else `:"if (context.sdf > boundary_".concat(f,` - 2.0 * context.aaWidth) {
    color = mix(borderColor_`).concat(f+1,", borderColor_").concat(f,", (context.sdf - boundary_").concat(f,` + 2.0 * context.aaWidth) / (2.0 * context.aaWidth));
  } else if (context.sdf > boundary_`).concat(f+1,`) {
    color = borderColor_`).concat(f+1,`;
  } else `)}).join(""),c=[].concat(rn(r.flatMap(function(b,f){var y=b.color;return xa(y)?["vec4 v_borderColor_".concat(f+1)]:[]})),rn(r.flatMap(function(b,f){var y=b.size;return lr(y)?["float v_borderSize_".concat(f+1)]:[]}))),h=r.flatMap(function(b,f){var y=b.color;return Vs(y)?["vec4 u_borderColor_".concat(f+1)]:[]}),g=[].concat(rn(c),rn(h)).join(", "),v=lr(r[0].size),_=`
vec4 layer_border(`.concat(g,`) {
  const float bias = 255.0 / 254.0;

  // Calculate border sizes (using context.shapeSize and context.pixelSize)
`).concat(e,`
`).concat(v?`
  // Early return if first border size is effectively zero (layer disabled)
  if (borderSize_1 <= context.aaWidth) {
    return vec4(0.0);
  }
`:"",`
  // Calculate fill border size (distribute remaining space)
  // Use inradiusFactor to get actual shape depth from the bounding size
  // For circle/square (inradiusFactor=1.0), this equals shapeSize
  // For triangle (inradiusFactor=0.5), this is half of shapeSize
  float shapeDepth = context.shapeSize * context.inradiusFactor;
  float fillBorderSize = (shapeDepth - (`).concat(i,")) / ").concat(t,`;
`).concat(s,`

  // Calculate cumulative boundaries (from outside to inside in SDF space)
  float boundary_0 = 0.0;  // Shape edge at context.sdf=0
`).concat(o,`

  // Set up colors
`).concat(l,`
`).concat(u,`

  // Select color based on SDF position with antialiasing
  // Note: outer edge AA (context.sdf > 0 transition) is handled by the composed generator's smoothstep
  vec4 color = vec4(0.0);
  `).concat(d,"{ color = borderColor_").concat(r.length,`; }

  return color;
}
`);return _}function ag(r){var n,t=(n=r?.borders)!==null&&n!==void 0?n:[];if(t.length===0)return{name:"border",uniforms:[],attributes:[],glsl:"vec4 layer_border() { return vec4(0.0); }"};var e=WebGL2RenderingContext,a=e.UNSIGNED_BYTE,i=e.FLOAT,s=t.flatMap(function(l,u){var d=l.color;return Vs(d)?[{name:"u_borderColor_".concat(u+1),type:"vec4",value:$u(d)}]:[]}),o=[].concat(rn(t.flatMap(function(l,u){var d=l.color;return xa(d)?[{name:"borderColor_".concat(u+1),size:4,type:a,normalized:!0,source:d.attribute,defaultValue:d.default}]:[]})),rn(t.flatMap(function(l,u){var d=l.size;return lr(d)?[{name:"borderSize_".concat(u+1),size:1,type:i,source:d.attribute,defaultValue:d.default}]:[]})));return{name:"border",uniforms:s,attributes:o,glsl:rg(t)}}function _a(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function ig(r){if(Array.isArray(r))return _a(r)}function og(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function qs(r,n){if(r){if(typeof r=="string")return _a(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?_a(r,n):void 0}}function sg(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Ao(r){return ig(r)||og(r)||qs(r)||sg()}function Xs(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function lg(r,n){if(typeof r!="object"||!r)return r;var t=r[Symbol.toPrimitive];if(t!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return(n==="string"?String:Number)(r)}function Ys(r){var n=lg(r,"string");return typeof n=="symbol"?n:n+""}function ug(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,Ys(e.key),e)}}function Ks(r,n,t){return n&&ug(r.prototype,n),Object.defineProperty(r,"prototype",{writable:!1}),r}function fr(r){return fr=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},fr(r)}function Zs(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(Zs=function(){return!!r})()}function dg(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function cg(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return dg(r)}function Qs(r,n,t){return n=fr(n),cg(r,Zs()?Reflect.construct(n,t||[],fr(r).constructor):n.apply(r,t))}function Ta(r,n){return Ta=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},Ta(r,n)}function Js(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&Ta(r,n)}function hg(){var r=`#version 300 es
in vec2 a_position;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
  `;return r}var Sa=[-1,1,1,1,-1,-1,1,-1],fg=new Float32Array(Sa),gg=(function(r){function n(t,e,a){var i;Xs(this,n),i=Qs(this,n,[t,e,a]),i.verticesCount=Sa.length/2;var s=i.normalProgram.buffer;return t.bindBuffer(t.ARRAY_BUFFER,s),t.bufferData(t.ARRAY_BUFFER,fg,t.STATIC_DRAW),t.bindBuffer(t.ARRAY_BUFFER,null),i}return Js(n,r),Ks(n,[{key:"getDefinition",value:function(){var e=this.getCustomLayerDefinition(),a=e.FRAGMENT_SHADER_SOURCE,i=e.CAMERA_UNIFORMS,s=e.DATA_UNIFORMS;return{UNIFORMS:[].concat(Ao(i),Ao(s)),FRAGMENT_SHADER_SOURCE:a,VERTEX_SHADER_SOURCE:hg(),VERTICES:4,METHOD:WebGL2RenderingContext.TRIANGLE_STRIP,ATTRIBUTES:[{name:"a_position",size:2,type:WebGL2RenderingContext.FLOAT}]}}},{key:"hasNothingToRender",value:function(){return!1}},{key:"setUniforms",value:function(e,a){this.setCameraUniforms(e,a)}},{key:"cacheData",value:function(){var e=this.normalProgram.gl;e.useProgram(this.normalProgram.program),this.cacheDataUniforms(this.normalProgram)}},{key:"render",value:function(e){this.bindProgram(this.normalProgram),this.renderProgram(e,this.normalProgram),this.unbindProgram(this.normalProgram)}},{key:"drawWebGL",value:function(e,a){var i=a.gl;i.drawArrays(e,0,Sa.length/2)}},{key:"bindProgram",value:function(e){var a=this,i=e.gl,s=e.buffer;i.bindBuffer(i.ARRAY_BUFFER,s);var o=0;this.ATTRIBUTES.forEach(function(l){return o+=a.bindAttribute(l,e,o)})}}])})(Ft),pg=0;function vg(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:"webgl-layer-".concat(pg++);return n.addCustomLayerProgram(e,r,function(a){return new t(a,null,n)}),function(){return n.removeCustomLayerProgram(e)}}function mg(r,n,t){return(n=Ys(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function bg(r){if(Array.isArray(r))return r}function yg(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n!==0)for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function xg(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Ro(r,n){return bg(r)||yg(r,n)||qs(r,n)||xg()}function Do(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function Co(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?Do(Object(t),!0).forEach(function(e){mg(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):Do(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function _g(){return`#version 300 es
precision mediump float;

uniform vec4 u_color;

out vec4 fragColor;

void main() {
  // Premultiply alpha to match sigma's (ONE, ONE_MINUS_SRC_ALPHA) blend mode
  fragColor = vec4(u_color.rgb * u_color.a, u_color.a);
}
`}var Tg={color:"rgba(255, 255, 255, 0.5)"};function Sg(r){var n=Co(Co({},Tg),r||{}),t=n.color,e=Ht(t),a=Ro(e,4),i=a[0],s=a[1],o=a[2],l=a[3],u=(function(d){function c(){return Xs(this,c),Qs(this,c,arguments)}return Js(c,d),Ks(c,[{key:"getCustomLayerDefinition",value:function(){return{FRAGMENT_SHADER_SOURCE:_g(),DATA_UNIFORMS:[],CAMERA_UNIFORMS:["u_color"]}}},{key:"cacheDataUniforms",value:function(g){}},{key:"setCameraUniforms",value:function(g,v){var _=v.gl,b=v.uniformLocations;_.uniform4f(b.u_color,i/255,s/255,o/255,l/255)}}])})(gg);return u.setColor=function(d){var c=Ht(d),h=Ro(c,4);i=h[0],s=h[1],o=h[2],l=h[3]},u}const ko={0:"#1e56a0",1:"#0f766e",2:"#d97706",3:"#7c3aed",4:"#0284c7",5:"#be185d"},Lo={0:"#60a5fa",1:"#34d399",2:"#fbbf24",3:"#c4b5fd",4:"#38bdf8",5:"#fb7185"},ur={directed:"#3b82f6",undirected:"#8b5cf6"},ea='Inter, "Noto Sans SC", "PingFang SC", system-ui, sans-serif',Eg=new Set(["prerequisite","causality","causal","depends_on","depends","supports","support","derives","extends","part_of","contains","precedes","leads_to","explains","example"]);function wg(r,n){return typeof n=="boolean"?n:r?Eg.has(r.toLowerCase()):!1}function Po(r){return r.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}function Ag(r,n=18){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function Rg(r){return r>200?196:r>80?168:136}function Dg(r){const{nodeCount:n,cameraRatio:t,rankedScores:e,connectedNodeCount:a,minConnectedScore:i,minScore:s,maxScore:o,nodeSizeMin:l,nodeSizeMax:u,scaleSize:d}=r;if(n<=36)return{tier:0,labelDensity:1,labelRenderedSizeThreshold:0};const c=Math.max(1e-6,o-s),h=(v,_)=>{const b=Math.min(1,Math.max(0,(v-s)/c)),f=l+b*(u-l);return Math.max(0,Math.round((d(f,_)-.05)*10)/10)},g=(v,_)=>{const b=Math.min(e.length-1,Math.max(0,v-1)),f=e[b]??s;return a>=8?Math.max(f,i):f};if(t>=.88){const v=n>240?18:n>100?24:28;return{tier:1,labelDensity:.08,labelRenderedSizeThreshold:h(g(v),.88)}}if(t>=.66){const v=n>240?34:n>100?44:52;return{tier:2,labelDensity:.14,labelRenderedSizeThreshold:h(g(v),.66)}}if(t>=.42){const v=n>240?96:110;return{tier:3,labelDensity:.24,labelRenderedSizeThreshold:h(g(v),.42)}}if(t>=.24){const v=a>=8?s+(i-s)*.35:s;return{tier:4,labelDensity:.48,labelRenderedSizeThreshold:h(v,.24)}}return{tier:5,labelDensity:1.2,labelRenderedSizeThreshold:0}}const Cg={hub:"跨资料枢纽",settled:"已沉淀",collected:"已收录"};function ta(){return"collected"}function na(r,n,t,e){return[r||void 0,Cg[n],`${t} 次出现`,e>0?`${e} 条连线`:void 0].filter(Boolean).join(" · ")}function ra(r,n){switch(r){case"hub":return{borderColor:n?"#fbbf24":"#d97706",borderSize:.19,dotColor:n?"#fbbf24":"#d97706"};case"settled":return{borderColor:n?"#34d399":"#0d9488",borderSize:.15,dotColor:n?"#34d399":"#0d9488"};default:return{borderColor:n?"#333845":"#d6dbe5",borderSize:.11,dotColor:n?"#6b7280":"#8b92a1"}}}const kg=J.forwardRef(function({data:n,dark:t,domainFilter:e,edgeKindFilter:a="all",egoDepth:i=1,timelapseVisibleIds:s=null,timelapseHighlightId:o=null,query:l,selectedId:u,pathNodeIds:d,pathEdgeIds:c,insightTierById:h,onSelect:g,onCommunitiesChange:v,onConceptCommunityMapChange:_,onFallbackList:b},f){const y=J.useRef(null),m=J.useRef(null),p=J.useRef(null),x=J.useRef(null),[T,E]=J.useState(null),[A,C]=J.useState(null),R=J.useRef(g);R.current=g;const z=J.useRef(s);z.current=s;const k=t?Lo:ko,S=t?"#15171c":"#f5f4f0",N=t?"#1b1d23":"#ffffff",M=t?"#f2f0ea":"#17181c",I=J.useRef(t);I.current=t;const w=J.useRef(M);w.current=M;const P=J.useMemo(()=>{const O=new Map;for(const X of n.concepts)O.set(X.id,X);return O},[n.concepts]),{graph:L,rawCommunities:W,minScore:H,maxScore:j,rankedScores:U,connectedNodeCount:q,minConnectedScore:Z,initialSpan:ce,layoutGroups:pe}=J.useMemo(()=>{const O=new Pe({type:"directed",multi:!1}),X=n.concepts,B=n.links,ge=n.domains,he=new Map;ge.forEach(ee=>{he.set(ee.id,ee.name)});const xe=I.current,ve=xe?Lo:ko,Fe=xe?"#1b1d23":"#ffffff",Be=X.length>120?14:18;X.forEach((ee,be)=>{const Ae=ee.mention_count??1,Re=ee.source_graph_title||(ee.domain_id?he.get(ee.domain_id):void 0)||"",Me=ta(),He=ra(Me,xe);O.addNode(ee.id,{x:0,y:0,score:1,rank:be,label:Ag(ee.canonical_label,Be),fullLabel:ee.canonical_label,sourceTag:Re,metaText:na(Re,Me,Ae,0),modularityClass:0,communityId:ee.domain_id||"unassigned",domainId:ee.domain_id||"unassigned",degree:0,mentions:Ae,insightTier:Me,color:ve[0],surfaceColor:Fe,statusDotColor:He.dotColor,borderColor:He.borderColor,borderSize:He.borderSize})});const je=new Map;for(const ee of B){if(!O.hasNode(ee.from_concept)||!O.hasNode(ee.to_concept)||ee.from_concept===ee.to_concept)continue;const be=JSON.stringify([ee.from_concept,ee.to_concept]),Ae=je.get(be);Ae?Ae.push(ee):je.set(be,[ee])}for(const ee of je.values()){const be=ee[0],Ae=ee.some(Me=>wg(Me.relation_type,Me.directed==null?void 0:!!Me.directed)),Re=new Set(ee.map(Me=>{const He=Io(Me.relation_type||"related");return Me.status==="confirmed"?He:He+"（待确认）"}));O.addEdgeWithKey(be.id,be.from_concept,be.to_concept,{edgeKind:Ae?"directed":"undirected",relationType:be.relation_type||"related",label:[...Re].join(" / "),linkIds:ee.map(Me=>Me.id)})}const de=qf(O,X.map(ee=>({id:ee.id,label:ee.canonical_label,domainId:ee.domain_id??null,sourceGraphId:ee.source_graph_id??null,sourceGraphTitle:ee.source_graph_title??null,mentions:ee.mention_count??1})),ge);O.forEachNode(ee=>{const be=de.nodeCommunityId[ee]??"unassigned",Ae=de.nodePaletteIdx[ee]??0;O.setNodeAttribute(ee,"communityId",be),O.setNodeAttribute(ee,"modularityClass",Ae),O.setNodeAttribute(ee,"color",ve[Ae%6])});let We=1/0,fe=-1/0,we=0,ye=1/0;O.forEachNode((ee,be)=>{const Ae=O.degree(ee),Re=(Ae>0?3.5:0)+Ae*1.65+Math.log1p(Math.max(0,be.mentions))*1.4,Me=ta(),He=ra(Me,xe);O.setNodeAttribute(ee,"degree",Ae),O.setNodeAttribute(ee,"score",Re),O.setNodeAttribute(ee,"insightTier",Me),O.setNodeAttribute(ee,"statusDotColor",He.dotColor),O.setNodeAttribute(ee,"borderColor",He.borderColor),O.setNodeAttribute(ee,"borderSize",He.borderSize),O.setNodeAttribute(ee,"metaText",na(be.sourceTag,Me,be.mentions,Ae)),Re<We&&(We=Re),Re>fe&&(fe=Re),Ae>0&&(we+=1,Re<ye&&(ye=Re))}),Number.isFinite(We)||(We=0),(!Number.isFinite(fe)||fe<=We)&&(fe=We+1),Number.isFinite(ye)||(ye=We);const me=O.nodes().sort((ee,be)=>{const Ae=O.getNodeAttributes(ee),Re=O.getNodeAttributes(be);return(Re.degree>0?1:0)!=(Ae.degree>0?1:0)?Re.degree>0?1:-1:Re.score!==Ae.score?Re.score-Ae.score:Re.degree!==Ae.degree?Re.degree-Ae.degree:Re.mentions!==Ae.mentions?Re.mentions-Ae.mentions:ee.localeCompare(be)}),re=new Array(me.length);me.forEach((ee,be)=>{O.setNodeAttribute(ee,"rank",be),re[be]=O.getNodeAttribute(ee,"score")});const Ne=O.order<400?So(O,de.nodeCommunityId):0;return{graph:O,rawCommunities:de.communities,minScore:We,maxScore:fe,rankedScores:re,connectedNodeCount:we,minConnectedScore:ye,initialSpan:Ne,layoutGroups:de.nodeCommunityId}},[n]),Ee=J.useRef(null),[Ie,se]=J.useState(null),te=ce||(Ie?.graph===L?Ie.span:0);J.useEffect(()=>{if(ce)return;const O=Yf(L,pe),X=JSON.stringify(O),B=Ee.current;if(B?.key===X&&Eo(L,O.ids,B.result)){se({graph:L,span:B.result.span});return}let ge=!0,he;const xe=()=>{ge=!1,he?.terminate()},ve=()=>{ge&&(xe(),se({graph:L,span:So(L,pe)}))};try{he=new Worker(new URL("/static/app/assets/galaxyLayout.worker-DyR1IWYx.js",import.meta.url),{type:"module"}),he.onerror=ve,he.onmessageerror=ve,he.onmessage=({data:Fe})=>{if(ge){if(!Eo(L,O.ids,Fe)){ve();return}xe(),Ee.current={key:X,result:Fe},se({graph:L,span:Fe.span})}},he.postMessage(O)}catch{ve()}return xe},[L,ce,pe]);const{communities:ne,conceptCommunityMap:Ue}=J.useMemo(()=>{const O=W.map(ge=>({id:ge.id,label:ge.label,color:k[ge.paletteIdx%6],count:ge.count,source:ge.source,isIsolatedGroup:ge.isIsolatedGroup})),X=new Map;for(const ge of O)X.set(ge.id,ge);const B={};return L.forEachNode((ge,he)=>{const xe=X.get(he.communityId);xe&&(B[ge]={id:xe.id,label:xe.label,color:xe.color})}),{communities:O,conceptCommunityMap:B}},[W,L,k]);return J.useEffect(()=>{v?.(ne)},[ne,v]),J.useEffect(()=>{_?.(Ue)},[Ue,_]),J.useEffect(()=>{const O=y.current;if(!O||!te)return;C(null);const B=document.createElement("canvas").getContext("2d");function ge({attributes:le}){const De=String(le.metaText||"").trim();if(!De)return null;const ue=w.current,Ce=typeof le.statusDotColor=="string"&&le.statusDotColor?le.statusDotColor:ue,Ze=11;let $e=De.length*10+22;return B&&(B.font=`${Ze}px ${ea}`,$e=Math.ceil(B.measureText(De).width)+22),{type:"svg",svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${$e}" height="19">
            <circle cx="6" cy="9.5" r="3" fill="${Po(Ce)}" />
            <text x="14" y="13" font-family='${ea}' font-size="${Ze}" fill="${ue}" opacity="0.82">${Po(De)}</text>
          </svg>`}}const he=L.order>80?.78:L.order>30?.94:1.15,xe=te*.0085*he,ve=te*.025*he,Fe=te*.0022*he,Be=te*.0046*he,je=()=>new Lf(L,O,{customNodeState:{status:"normal"},customEdgeState:{status:"normal"},customGraphState:{hasActiveSubgraph:!1,isDark:I.current},primitives:{depthLayers:["edges","nodes","overlay","activeEdges","activeNodes","focusedNodes"],nodes:{shapes:[Kf()],variables:{borderColor:{type:"color",default:"#ffffff"},borderSize:{type:"number",default:.11},surfaceColor:{type:"color",default:"#ffffff"}},layers:[as(),ag({borders:[{size:{attribute:"borderSize",default:.11},color:{attribute:"borderColor",default:"#ffffff"},mode:"relative"},{size:.07,color:{attribute:"surfaceColor",default:"#ffffff"},mode:"relative"},{size:0,fill:!0,color:{attribute:"color"}}]})],labelAttachments:{conceptMeta:ge}},edges:{paths:[is(),Zf(),os()],extremities:[Qf({lengthRatio:6,widthRatio:4})],layers:[fn()]}},styles:{stage:{background:"transparent"},nodes:[bi.nodes,{color:{attribute:"color"},labelFont:ea,labelSize:12,labelColor:"#17181c",backdropColor:"#ffffff",backdropBorderColor:"#ded5c4",backdropBorderWidth:1,backdropCornerRadius:10,backdropShadowColor:"rgba(42, 32, 18, 0.12)",backdropLabelPadding:10,labelBackgroundColor:"#ffffffcc",labelBackgroundPadding:3,size:{attribute:"score",min:xe,max:ve,minValue:H,maxValue:j}},{when:(le,De,{isDark:ue})=>!!ue,then:{labelColor:"#f2f0ea",backdropColor:"#1b1d23",backdropBorderColor:"#3b352c",backdropShadowColor:"rgba(0, 0, 0, 0.42)",labelBackgroundColor:"#1b1d23cc"}},{matchState:"status",cases:{normal:{depth:"nodes"},active:{depth:"activeNodes"}}},{when:(le,{status:De},{hasActiveSubgraph:ue})=>!!ue&&De==="active",then:{labelVisibility:"visible"}},{when:(le,{isHovered:De,isHighlighted:ue})=>De||ue,then:{depth:"focusedNodes",labelVisibility:"visible",labelAttachment:"conceptMeta",backdropVisibility:"visible"}},{when:(le,{status:De},{hasActiveSubgraph:ue})=>ue&&De==="normal",then:{labelVisibility:"hidden"}}],edges:[bi.edges,{depth:"edges",path:"straight",parallelPath:"curved",selfLoopPath:"loop",opacity:.3,size:Fe,color:{attribute:"edgeKind",dict:ur}},{when:(le,De,{isDark:ue})=>!!ue,then:{opacity:.36}},{matchData:"edgeKind",cases:{directed:{head:"arrow"}}},{matchState:"status",cases:{direct:{depth:"activeEdges",opacity:1,size:Be},indirect:{depth:"activeEdges",opacity:.5,size:Be*.85},path:{depth:"activeEdges",opacity:1,size:Be*1.35,color:"#1d4ed8"}}},{when:(le,{status:De},{isDark:ue})=>De==="path"&&!!ue,then:{color:"#60a5fa"}}]},settings:{itemSizesReference:"positions",renderLabels:!0,renderEdgeLabels:L.size<=60,labelDensity:L.order<=36?1:.08,labelGridCellSize:Rg(L.order),labelRenderedSizeThreshold:L.order<=36?0:12,stagePadding:68,minCameraRatio:.05,maxCameraRatio:4.5,allowInvalidContainer:!0}});let de;try{de=je()}catch(le){C(le instanceof Error?le.message:"WebGL 星图渲染初始化失败");return}const We=I.current?"#15171c":"#f5f4f0",fe=Sg({color:`${We}00`});vg("overlay",de,fe),p.current=de,x.current=fe;let we=-1,ye=-1,me=-1;const re=(le=!1)=>{const De=de.getCamera().getState().ratio,ue=Dg({nodeCount:L.order,cameraRatio:De,rankedScores:U,connectedNodeCount:q,minConnectedScore:Z,minScore:H,maxScore:j,nodeSizeMin:xe,nodeSizeMax:ve,scaleSize:(Ce,Ze)=>de.scaleSize(Ce,Ze)});!le&&ue.tier===we||(we=ue.tier,!(Math.abs(ue.labelDensity-ye)<1e-4&&Math.abs(ue.labelRenderedSizeThreshold-me)<.05)&&(ye=ue.labelDensity,me=ue.labelRenderedSizeThreshold,de.setSettings({labelDensity:ue.labelDensity,labelRenderedSizeThreshold:ue.labelRenderedSizeThreshold})))},Ne=le=>{const De=new Map,ue=new Map;L.forEachNode((Ze,$e)=>{if(le&&!le.has(Ze))return;let G=De.get($e.communityId),V=ue.get($e.communityId);(!G||!V)&&(G=[],V=[],De.set($e.communityId,G),ue.set($e.communityId,V)),G.push($e.x),V.push($e.y)});const Ce=new Map;return De.forEach((Ze,$e)=>{const G=ue.get($e);!G||Ze.length<4||(Ze.sort((V,ae)=>V-ae),G.sort((V,ae)=>V-ae),Ce.set($e,{medianX:Ze[Math.floor(Ze.length/2)],topY:G[Math.min(G.length-1,Math.floor(G.length*.88))],count:Ze.length}))}),Ce},ee=Ne(null);let be=null,Ae=ee,Re=[],Me=!0,He=Number.NaN,zn=Number.NaN,pt=Number.NaN,_t=Number.NaN,nt;const Rt=[],Sr=le=>{const De=le.querySelectorAll("[data-cluster-wm]"),ue=[];De.forEach(Ce=>{ue.push({el:Ce,cid:Ce.dataset.clusterWm||"",halfW:Math.max(48,Math.ceil((Ce.offsetWidth||100)/2)+8),h:Math.max(24,(Ce.offsetHeight||22)+8),lastOpacity:Ce.style.opacity,lastTransform:Ce.style.transform})}),Re=ue,Me=!1},qt=(le=!1)=>{const De=m.current;if(!De)return;const ue=de.getCamera().getState(),Ce=z.current;if((Me||De.childElementCount!==Re.length)&&(Sr(De),le=!0),!le&&ue.x===He&&ue.y===zn&&ue.ratio===pt&&ue.angle===_t&&Ce===nt)return;He=ue.x,zn=ue.y,pt=ue.ratio,_t=ue.angle,nt=Ce,Ce!==be&&(be=Ce,Ae=Ce?Ne(Ce):ee),Rt.length=0;const Ze=ue.ratio<.6?"0.82":"0.96";for(let $e=0;$e<Re.length;$e+=1){const G=Re[$e],V=Ae.get(G.cid);if(!V||V.count<4||ue.ratio<.42){G.lastOpacity!=="0"&&(G.el.style.opacity="0",G.lastOpacity="0");continue}const ae=de.graphToViewport({x:V.medianX,y:V.topY}),ke=Math.round(ae.x),_e=Math.round(ae.y-26),Qe=ke-G.halfW,Tt=_e-G.h,Dt=ke+G.halfW,Mn=_e;let Xa=!1;for(let Ar=0;Ar<Rt.length;Ar+=1){const Wn=Rt[Ar];if(!(Dt<Wn.x1||Qe>Wn.x2||Mn<Wn.y1||Tt>Wn.y2)){Xa=!0;break}}if(Xa){G.lastOpacity!=="0"&&(G.el.style.opacity="0",G.lastOpacity="0");continue}Rt.push({x1:Qe,y1:Tt,x2:Dt,y2:Mn});const wr=`translate3d(${ke}px, ${_e}px, 0) translate(-50%, -100%)`;G.lastTransform!==wr&&(G.el.style.transform=wr,G.lastTransform=wr),G.lastOpacity!==Ze&&(G.el.style.opacity=Ze,G.lastOpacity=Ze)}},Nt=()=>{Me=!0,re(!0),qt(!0)},rt=({node:le})=>{const De=P.get(le)??null;R.current(De)},vt=()=>{R.current(null)},at=({node:le})=>{E(le),O.style.cursor="pointer"},Er=()=>{E(null),O.style.cursor="grab"},Ke=le=>{le.preventDefault(),C("浏览器 WebGL 上下文已暂停")},Xt=()=>{re(!1)},Ge=()=>{qt(!1)};de.on("clickNode",rt),de.on("clickStage",vt),de.on("enterNode",at),de.on("leaveNode",Er),de.on("afterRender",Ge),de.on("resize",Nt),de.getCamera().on("updated",Xt),re(!0),qt(!0);const Yt=O.querySelectorAll("canvas");return Yt.forEach(le=>le.addEventListener("webglcontextlost",Ke)),()=>{Yt.forEach(le=>le.removeEventListener("webglcontextlost",Ke)),de.kill(),p.current=null,x.current=null}},[L,H,j,U,q,Z,te,P]),J.useEffect(()=>{L.forEachNode((X,B)=>{const ge=h?.[X]??ta(),he=ra(ge,t),xe=k[B.modularityClass%6],ve=na(B.sourceTag,ge,B.mentions,B.degree);B.insightTier!==ge&&L.setNodeAttribute(X,"insightTier",ge),B.color!==xe&&L.setNodeAttribute(X,"color",xe),B.surfaceColor!==N&&L.setNodeAttribute(X,"surfaceColor",N),B.borderColor!==he.borderColor&&L.setNodeAttribute(X,"borderColor",he.borderColor),B.borderSize!==he.borderSize&&L.setNodeAttribute(X,"borderSize",he.borderSize),B.statusDotColor!==he.dotColor&&L.setNodeAttribute(X,"statusDotColor",he.dotColor),B.metaText!==ve&&L.setNodeAttribute(X,"metaText",ve)});const O=p.current;O&&(O.setGraphState({isDark:t}),O.refresh({skipIndexation:!0}))},[L,t,k,N,h]),J.useEffect(()=>{const O=p.current,X=x.current;if(!O||!X)return;const B=l.trim().toLowerCase(),ge=d.length>0,he=new Set(d),xe=new Set(c),ve=T||u,Fe=e!=="all",Be=a!=="all",je=!!B,de=s!==null,We=!!(ve||ge||Fe||Be||je||de);if(de&&s)L.forEachNode(fe=>{const we=s.has(fe);O.setNodeState(fe,{status:we?"active":"normal",isHighlighted:!!(o&&fe===o&&we)})}),L.forEachEdge((fe,we,ye,me)=>{const Ne=(!Be||we.edgeKind===a)&&s.has(ye)&&s.has(me);O.setEdgeState(fe,{status:Ne?"direct":"normal"})});else if(ge)L.forEachNode(fe=>{const we=he.has(fe);O.setNodeState(fe,{status:we?"active":"normal",isHighlighted:we})}),L.forEachEdge((fe,we,ye,me)=>{const re=we.linkIds.some(Ne=>xe.has(Ne))||xe.size===0&&he.has(ye)&&he.has(me);O.setEdgeState(fe,{status:re?"path":"normal"})});else if(ve&&L.hasNode(ve)){const fe=new Set(L.neighbors(ve)),we=new Set([ve,...fe]);if(i===2)for(const ye of fe)for(const me of L.neighbors(ye))we.add(me);L.forEachNode(ye=>{const me=we.has(ye);O.setNodeState(ye,{status:me?"active":"normal",isHighlighted:ye===u})}),L.forEachEdge((ye,me,re,Ne)=>{if(Be&&me.edgeKind!==a){O.setEdgeState(ye,{status:"normal"});return}let ee="normal";re===ve||Ne===ve?ee="direct":we.has(re)&&we.has(Ne)&&(ee="indirect"),O.setEdgeState(ye,{status:ee})})}else if(Fe||je||Be){const fe=new Set,we=new Set;Be&&L.forEachEdge((ye,me,re,Ne)=>{me.edgeKind===a&&(we.add(re),we.add(Ne))}),L.forEachNode((ye,me)=>{const re=!Fe||me.communityId===e||me.domainId===e,Ne=!je||(me.fullLabel||me.label).toLowerCase().includes(B),ee=!Be||we.has(ye),be=re&&Ne&&ee;be&&fe.add(ye),O.setNodeState(ye,{status:be?"active":"normal",isHighlighted:je&&be})}),L.forEachEdge((ye,me,re,Ne)=>{const be=(!Be||me.edgeKind===a)&&fe.has(re)&&fe.has(Ne);O.setEdgeState(ye,{status:be?Be?"direct":"indirect":"normal"})})}else L.forEachNode(fe=>{O.setNodeState(fe,{status:"normal",isHighlighted:!1})}),L.forEachEdge(fe=>{O.setEdgeState(fe,{status:"normal"})});X.setColor(We?`${S}cc`:`${S}00`),O.setGraphState({hasActiveSubgraph:We})},[L,te,T,u,e,a,i,s,o,l,d,c,S]),J.useImperativeHandle(f,()=>({zoomIn:()=>{p.current?.getCamera().zoomIn({duration:On(240),factor:1.5})},zoomOut:()=>{p.current?.getCamera().zoomOut({duration:On(240),factor:1.5})},fit:()=>{p.current?.getCamera().reset({duration:On(320)})},focus:O=>{const X=p.current;if(!X)return;const B=X.getNodeDisplayData(O);B&&X.getCamera().animate({x:B.x,y:B.y,ratio:.36},{duration:On(420)})}}),[]),A?D.jsxs("div",{className:"h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-[var(--bg-app)]",children:[D.jsx("p",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"当前环境暂不支持 WebGL 星图渲染"}),D.jsx("p",{className:"text-xs text-[var(--ink-muted)] max-w-sm",children:A}),b?D.jsx("button",{type:"button",onClick:b,className:"px-4 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:"切换至列表视图"}):null]}):D.jsxs("div",{className:"w-full h-full relative overflow-hidden",children:[D.jsx("div",{ref:y,"aria-label":"概念星图 WebGL 画布","data-sigma-canvas":"true",className:"w-full h-full relative select-none cursor-grab active:cursor-grabbing",style:{backgroundColor:S}}),D.jsxs("div",{hidden:!!te,role:"status",className:"absolute inset-0 place-content-center text-center text-xs text-[var(--ink-muted)]",children:["正在排列 ",L.order.toLocaleString()," 个概念…"]}),D.jsx("div",{ref:m,"aria-hidden":"true",className:"pointer-events-none absolute inset-0 overflow-hidden",children:ne.filter(O=>!O.isIsolatedGroup&&!O.id.startsWith("louvain-micro-")&&O.count>=4).slice(0,7).map(O=>D.jsxs("span",{"data-cluster-wm":O.id,className:"reader-serif pointer-events-none select-none absolute left-0 top-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium tracking-wide whitespace-nowrap transition-opacity duration-200",style:{opacity:0,backgroundColor:t?"rgba(22, 24, 30, 0.90)":"rgba(255, 255, 255, 0.92)",color:t?"#f2f3f6":"#14171f",border:`1px solid ${O.color}70`,backdropFilter:"blur(8px)",WebkitBackdropFilter:"blur(8px)",boxShadow:t?"0 4px 12px rgba(0, 0, 0, 0.42)":"0 3px 10px rgba(17, 20, 26, 0.10)"},children:[D.jsx("i",{className:"h-2 w-2 rotate-45 shrink-0",style:{backgroundColor:O.color}}),D.jsx("span",{children:O.label})]},O.id))})]})});function aa(r){const n=r;return typeof n.source_count=="number"&&Number.isFinite(n.source_count)?n.source_count:Array.isArray(n.source_ids)?new Set(n.source_ids.filter(Boolean)).size:Array.isArray(n.sources)?n.sources.length:null}function tr(r){if(!r)return"";const n=wl(fl(r));return n?n.replace(/(?:关系)?命题\s*claim-[\w-]+[^。；;]*[。；;\s]*/giu,"").replace(/\bclaim-\d+\b/giu,"").replace(/^[\s;；，,。:：·-]+/,"").replace(/\s+/g," ").trim():""}function Lg(r){const n=[],t=(r.communityLabel||"").trim();return t&&t.toLowerCase()!==r.canonicalLabel.trim().toLowerCase()&&n.push(t),r.sourceCount!=null&&r.sourceCount>=2&&n.push(`跨 ${r.sourceCount} 篇资料`),n.push(r.degree>0?`关联 ${r.degree} 个概念`:"待建立概念关联"),n.join(" · ")}function ia(r){const{mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i}=r,s=a>0||i,o=t!==null&&t>=2,l=e>=3;if(s){const u=a>0&&i?`已被 ${a} 条随记双链引用，并纳入线索白板沉淀。`:a>0?`已被 ${a} 条随记通过 [[双链]] 引用沉淀。`:"已纳入线索白板并形成整理结构，可结合原文继续深挖。";return{tier:"settled",badgeLabel:"已沉淀",shortLabel:"已沉淀",badgeVariant:"success",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:u}}return o?{tier:"hub",badgeLabel:"跨资料枢纽",shortLabel:"跨资料",badgeVariant:"warm",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:`已在 ${t} 篇资料中交汇出现，建议通过随记双链或线索白板系统沉淀。`}:l?{tier:"collected",badgeLabel:"高频关联概念",shortLabel:"高频关联",badgeVariant:"neutral",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:t===1?"在当前资料中与多个概念高频关联，可结合随记双链或白板进一步梳理。":"在星图中与多个概念高频关联，可点击查看具体出处或结合伴读梳理脉络。"}:{tier:"collected",badgeLabel:"已收录",shortLabel:"已收录",badgeVariant:"neutral",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:"已收录入概念星图，可结合伴读追问来龙去脉或核对来源白板。"}}function ap(){const[r,n]=el(),{data:t,isLoading:e,isError:a,error:i,refetch:s,isFetching:o}=tl(),{data:l=[]}=nl(!1),u=Rr(G=>G.resolvedTheme),d=Rr(G=>G.setImportOpen),c=Rr(G=>G.pushToast),h=rl(G=>G.standaloneNotes),g=Al(G=>G.byGraph),v=r.get("concept"),{data:_,isLoading:b}=al(v),f=J.useRef(null),[y,m]=J.useState("all"),[p,x]=J.useState(!1),[T,E]=J.useState("all"),[A,C]=J.useState(1),[R,z]=J.useState(!1),[k,S]=J.useState(!1),[N,M]=J.useState(0),[I,w]=J.useState(1),[P,L]=J.useState(!0),[W,H]=J.useState(!1),[j,U]=J.useState(""),[q,Z]=J.useState("canvas"),[ce,pe]=J.useState(!1),[Ee,Ie]=J.useState(!1),[se,te]=J.useState([]),[ne,Ue]=J.useState({}),[O,X]=J.useState(!1),[B,ge]=J.useState(""),[he,xe]=J.useState(""),[ve,Fe]=J.useState(!1),[Be,je]=J.useState(""),[de,We]=J.useState(null),[fe,we]=J.useState(!1),ye=t?.snapshot?.data_revision,me=J.useRef(0);J.useEffect(()=>{me.current+=1,We(null),je(""),Fe(!1)},[ye]);const re=t?.concepts??[],Ne=t?.links??[],ee=t?.domains??[],{connectedConceptIds:be,degreeByConceptId:Ae}=J.useMemo(()=>{const G=new Set(re.map(_e=>_e.id)),V=new Set,ae=new Map,ke=new Set;for(const _e of Ne)if(_e.from_concept!==_e.to_concept&&G.has(_e.from_concept)&&G.has(_e.to_concept)){const Qe=`${_e.from_concept}__${_e.to_concept}`;if(ke.has(Qe))continue;ke.add(Qe),V.add(_e.from_concept),V.add(_e.to_concept),ae.set(_e.from_concept,(ae.get(_e.from_concept)??0)+1),ae.set(_e.to_concept,(ae.get(_e.to_concept)??0)+1)}return{connectedConceptIds:V,degreeByConceptId:ae}},[re,Ne]),{noteCiteCountByConceptId:Re,boardCitedConceptIds:Me,curatedGraphIds:He}=J.useMemo(()=>{const G=new Map;for(const ke of h){const _e=new Set;for(const Qe of Ya(ke.body))Qe.kind==="concept"&&_e.add(Qe.id);for(const Qe of _e)G.set(Qe,(G.get(Qe)??0)+1)}const V=new Set,ae=new Set;for(const[ke,_e]of Object.entries(g)){(_e.groups.length>0||_e.pinnedNotes.length>0||_e.customEdges.length>0||_e.stages.length>0||Object.keys(_e.positions).length>0)&&ae.add(ke);for(const Tt of _e.pinnedNotes)for(const Dt of Ya(Tt.body))Dt.kind==="concept"&&V.add(Dt.id)}return{noteCiteCountByConceptId:G,boardCitedConceptIds:V,curatedGraphIds:ae}},[h,g]),zn=J.useMemo(()=>{const G={};for(const V of re){const ae=ia({mentionCount:V.mention_count??1,sourceCount:aa(V),degree:Ae.get(V.id)??0,noteCiteCount:Re.get(V.id)??0,inCuratedBoard:Me.has(V.id)||!!(V.source_graph_id&&He.has(V.source_graph_id))});G[V.id]=ae.tier}return G},[re,Ae,Re,Me,He]),pt=be.size,_t=Math.max(0,re.length-pt),nt=p&&pt>0&&_t>0,Rt=nt?pt:re.length,Sr=J.useMemo(()=>t?nt?{...t,concepts:t.concepts.filter(G=>be.has(G.id))}:t:null,[t,nt,be]),qt=J.useMemo(()=>re.map(G=>({value:G.id,label:G.canonical_label})),[re]),Nt=J.useMemo(()=>{const G=new Map;for(const V of ee)G.set(V.id,V.name);return G},[ee]),rt=J.useMemo(()=>[...re].sort((G,V)=>{const ae=G.created_at||"",ke=V.created_at||"";return ae&&ke&&ae!==ke?ae.localeCompare(ke):(V.mention_count??0)-(G.mention_count??0)}),[re]),vt=J.useMemo(()=>rt.map(G=>G.id),[rt]);J.useEffect(()=>{if(!k||!R||vt.length===0)return;const G=Math.max(1,Math.ceil(vt.length/40)),V=Math.round(190/I),ae=window.setInterval(()=>{M(ke=>ke>=vt.length?(S(!1),vt.length):Math.min(vt.length,ke+G))},V);return()=>window.clearInterval(ae)},[k,R,vt.length,I]);const at=rt.length>0?Math.min(rt.length,Math.max(1,N)):0,Er=J.useMemo(()=>!R||at===0?null:new Set(vt.slice(0,at)),[R,vt,at]),Ke=J.useMemo(()=>!R||at===0?null:rt[at-1]??null,[R,rt,at]);J.useEffect(()=>{!R||!P||W||!Ke||f.current?.focus(Ke.id)},[R,P,W,Ke]);const Xt=J.useMemo(()=>{if(!Ke)return null;const G=ne[Ke.id];if(G)return G;if(Ke.domain_id){const V=Nt.get(Ke.domain_id);if(V)return{label:V,color:"var(--accent)"}}return null},[Ke,ne,Nt]),Ge=J.useMemo(()=>re.find(G=>G.id===v)??null,[re,v]),Yt=J.useMemo(()=>{if(!Ge)return null;const G=ne[Ge.id];if(G)return G;if(Ge.domain_id){const V=Nt.get(Ge.domain_id);if(V)return{label:V,color:"var(--accent)"}}return null},[Ge,ne,Nt]),le=J.useMemo(()=>{if(!Ge)return null;const G=_?.mentions??[],V=G.length>0?new Set(G.map(ke=>ke.source_id||ke.graph_id)).size:aa(Ge),ae=Me.has(Ge.id)||!!(Ge.source_graph_id&&He.has(Ge.source_graph_id))||G.some(ke=>He.has(ke.graph_id));return ia({mentionCount:_?.concept?.mention_count??Ge.mention_count??G.length,sourceCount:V,degree:Ae.get(Ge.id)??_?.links.length??0,noteCiteCount:Re.get(Ge.id)??0,inCuratedBoard:ae})},[Ge,_,Ae,Re,Me,He]),De=J.useMemo(()=>{const G=j.trim().toLowerCase();return re.filter(V=>{if(nt&&!be.has(V.id))return!1;if(y!=="all"){if(y.startsWith("louvain-")||y.startsWith("isolated-")){const ae=ne[V.id];if(!ae||ae.id!==y)return!1}else if((V.domain_id||"unassigned")!==y)return!1}return G?V.canonical_label.toLowerCase().includes(G)||tr(V.summary||V.description).toLowerCase().includes(G):!0})},[re,ne,be,y,nt,j]),ue=J.useMemo(()=>{const G=j.trim().toLowerCase();return G?re.filter(V=>V.canonical_label.toLowerCase().includes(G)).slice(0,6):[]},[re,j]),Ce=J.useCallback(G=>{const V=new URLSearchParams(r);G?V.set("concept",G.id):V.delete("concept"),n(V,{replace:!0}),G&&f.current?.focus(G.id)},[r,n]);J.useEffect(()=>{if(!Ge||O)return;const G=V=>{if(V.key!=="Escape"||V.defaultPrevented)return;const ae=V.target;ae&&(ae.tagName==="INPUT"||ae.tagName==="TEXTAREA"||ae.isContentEditable)||Ce(null)};return window.addEventListener("keydown",G),()=>window.removeEventListener("keydown",G)},[Ge,O,Ce]);const Ze=async()=>{if(!B||!he||B===he){je("请选择两个不同的起点和终点概念。");return}const G=++me.current;Fe(!0),je("");try{const V=await ti.conceptPath(B,he);if(G!==me.current)return;We({labels:V.path.map(ae=>ae.canonical_label),nodeIds:V.path.map(ae=>ae.id),edgeIds:V.relations.map(ae=>ae.id),explanation:V.explanation||""})}catch(V){if(G!==me.current)return;We(null),je(kr(V,"这两个概念之间暂未找到连通路径。"))}finally{G===me.current&&Fe(!1)}},$e=async()=>{we(!0);try{await ti.galaxyDomainRefresh(),await s(),c({kind:"success",title:"已提交领域聚类刷新"})}catch(G){c({kind:"error",title:"领域刷新失败",description:kr(G)})}finally{we(!1)}};return D.jsx(gl,{children:D.jsxs("div",{className:"flex flex-col h-full min-h-0 overflow-hidden bg-[var(--bg-app)]",children:[D.jsx(il,{title:"概念星图",scrolled:q==="list"&&ce,subtitle:re.length>0?nt?`已聚焦 ${pt} 关联概念 · ${Ne.length} 连线（已折叠 ${_t} 待连线）`:`${re.length} 概念 · ${Ne.length} 连线`:void 0,center:re.length>0?D.jsx(ai,{value:q,onValueChange:Z,ariaLabel:"切换星图画布或列表视图",items:[{value:"canvas",label:"星图",icon:D.jsx(Cr,{className:"h-3.5 w-3.5"})},{value:"list",label:"列表",icon:D.jsx(Rl,{className:"h-3.5 w-3.5"})}]}):void 0,actions:re.length>0?D.jsxs(D.Fragment,{children:[D.jsxs(_l,{open:O,onOpenChange:X,children:[D.jsx(Tl,{asChild:!0,children:D.jsxs(zt,{size:"sm",variant:O||de?"secondary":"ghost",disabled:re.length<2,children:[D.jsx(Ll,{className:"h-3.5 w-3.5"}),"路径探索"]})}),D.jsxs(Sl,{align:"end",side:"bottom",sideOffset:8,className:"w-80 space-y-2.5",style:{maxWidth:"calc(100vw - 2rem)"},children:[D.jsxs("div",{className:"flex items-center justify-between",children:[D.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念最短路径探索"}),D.jsx("button",{type:"button","aria-label":"关闭路径探索",onClick:()=>X(!1),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:D.jsx(vn,{className:"h-3.5 w-3.5"})})]}),D.jsxs("div",{className:"grid grid-cols-1 gap-2",children:[D.jsx(ri,{ariaLabel:"起点概念",value:re.some(G=>G.id===B)?B:"",onValueChange:ge,options:qt,placeholder:"选择起点概念…"}),D.jsx(ri,{ariaLabel:"终点概念",value:re.some(G=>G.id===he)?he:"",onValueChange:xe,options:qt,placeholder:"选择终点概念…"})]}),D.jsxs("div",{className:"flex items-center gap-2",children:[D.jsxs(zt,{size:"sm",variant:"primary",disabled:ve,onClick:()=>{Ze()},children:[ve?D.jsx(Dr,{className:"h-3 w-3 animate-spin"}):null,"查找路径"]}),de?D.jsx(zt,{size:"sm",variant:"ghost",onClick:()=>{We(null),je("")},children:"清除高亮"}):null]}),Be?D.jsx("p",{className:"text-xs text-[var(--danger)]",children:Be}):null,de?D.jsxs("div",{className:"rounded-xl bg-[var(--accent-soft)] p-2.5 text-xs text-[var(--ink-secondary)]",children:[D.jsx("p",{className:"font-medium text-[var(--accent)]",children:de.labels.join(" → ")}),de.explanation?D.jsx("p",{className:"mt-1 text-xs leading-relaxed",children:de.explanation}):null]}):null]})]}),q==="canvas"?D.jsxs(zt,{size:"sm",variant:R?"secondary":"ghost",disabled:re.length<2,onClick:()=>{R?(z(!1),S(!1)):(Ce(null),We(null),M(1),z(!0),S(!0))},children:[k?D.jsx(oi,{className:"h-3.5 w-3.5"}):D.jsx(si,{className:"h-3.5 w-3.5"}),"生长回放"]}):null,D.jsxs(vl,{children:[D.jsx(ml,{asChild:!0,children:D.jsxs(zt,{size:"icon",variant:"ghost","aria-label":"更多星图选项",title:"更多星图选项",className:"relative",children:[D.jsx(El,{className:"h-4 w-4"}),nt?D.jsx("span",{"aria-hidden":"true",className:"absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]"}):null]})}),D.jsxs(bl,{align:"end",className:"w-52",children:[D.jsx(ni,{children:"视图与筛选"}),pt>0&&_t>0?D.jsxs(Bn,{onSelect:()=>{x(G=>{const V=!G;return V&&y.startsWith("isolated-")&&m("all"),V})},children:[D.jsx(Cr,{className:"h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0"}),D.jsx("span",{children:nt?`显示待连线 (+${_t})`:"仅看关联网络"})]}):null,q==="canvas"?D.jsxs(Bn,{onSelect:()=>Ie(G=>!G),children:[D.jsx(ii,{className:"h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0"}),D.jsx("span",{children:Ee?"收起星域图例":"展开星域图例与筛选"})]}):null,D.jsx(yl,{}),D.jsx(ni,{children:"数据维护"}),D.jsxs(Bn,{disabled:fe,onSelect:()=>{$e()},children:[D.jsx(Kt,{className:Je("h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0",fe&&"animate-spin")}),D.jsx("span",{children:"刷新领域聚类"})]}),D.jsxs(Bn,{disabled:o,onSelect:()=>{s()},children:[D.jsx(Ka,{className:Je("h-3.5 w-3.5 text-[var(--ink-secondary)] shrink-0",o&&"animate-spin")}),D.jsx("span",{children:"重新加载星图"})]})]})]})]}):void 0}),t?.totals?.outdated_graph_count?D.jsxs("p",{role:"status",className:"px-4 py-1 text-xs text-[var(--ink-secondary)] bg-[var(--bg-subtle)]",children:["已隐藏 ",t.totals.outdated_graph_count," 张旧版脉络。可在知识脉络查看历史，或从最新版资料重新提取。"]}):null,D.jsxs("div",{className:"flex-1 min-h-0 flex overflow-hidden",children:[D.jsxs("div",{className:"flex-1 min-w-0 h-full relative overflow-hidden",children:[e?D.jsxs("div",{className:"h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]",children:[D.jsx(Dr,{className:"h-4 w-4 animate-spin"}),"正在构建 WebGL 概念星图…"]}):a?D.jsx(Za,{icon:D.jsx(ol,{className:"h-5 w-5 text-[var(--danger)]"}),title:"星图读取失败",description:kr(i),action:D.jsx(zt,{size:"sm",onClick:()=>{s()},children:"重试"})}):re.length===0?D.jsx("div",{className:"h-full flex items-center justify-center p-6",children:D.jsx(Za,{illustration:D.jsx(xl,{}),title:l.length>0?"概念星图尚未点亮":"还没有全局概念",description:l.length>0?`资料库已有 ${l.length} 份资料，尚未提取跨资料概念脉络。打开任意资料并点击顶栏「提取线索」，即可将核心概念与跨资料关联汇聚到星图中。`:"导入资料并生成知识脉络后，跨资料的概念网络会自动在这里汇聚成概念星图。",action:D.jsxs("div",{className:"flex flex-col items-center gap-3.5 max-w-xl",children:[l.length>0?D.jsx("div",{className:"flex flex-wrap items-center justify-center gap-1.5",children:l.slice(0,5).map(G=>{const V=sl(G);return D.jsxs(Gt,{to:`/sources/${encodeURIComponent(G.id)}`,className:"inline-flex items-center gap-1.5 max-w-48 h-7 px-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors",children:[D.jsx(Kt,{className:"h-3 w-3 text-[var(--accent)] shrink-0"}),D.jsx("span",{className:"truncate",children:V.displayTitle})]},G.id)})}):null,D.jsxs("div",{className:"flex flex-wrap items-center justify-center gap-2",children:[l.length>0?D.jsxs(Gt,{to:`/sources/${encodeURIComponent(l[0].id)}`,className:"inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:[D.jsx(Kt,{className:"h-3.5 w-3.5"}),"打开资料并提取线索"]}):D.jsxs(zt,{variant:"primary",size:"sm",onClick:()=>d(!0),children:[D.jsx(Qa,{className:"h-3.5 w-3.5"}),"导入资料"]}),D.jsxs(Gt,{to:"/sources",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:["前往资料库",l.length>0?` (${l.length})`:""]}),D.jsx(Gt,{to:"/knowledge",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:"前往线索白板"})]})]})})}):q==="list"?D.jsx("div",{className:"h-full overflow-y-auto",onScroll:G=>{const V=G.currentTarget.scrollTop>8;pe(ae=>ae===V?ae:V)},children:D.jsxs("div",{className:"max-w-6xl mx-auto py-6 px-4 sm:px-8 space-y-4",children:[D.jsxs("div",{className:"v2-paper-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5",children:[D.jsxs("label",{className:"relative flex-1 min-w-44",children:[D.jsx(Ja,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),D.jsx("input",{value:j,onChange:G=>U(G.target.value),placeholder:"筛选列表中的概念或摘要…","aria-label":"筛选星图概念列表",className:"w-full h-8 pl-8 pr-7 rounded-full bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),j?D.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>U(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:D.jsx(vn,{className:"h-3 w-3"})}):null]}),D.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[se.length>0?D.jsxs(D.Fragment,{children:[D.jsxs("button",{type:"button",onClick:()=>m("all"),className:Je("px-2.5 py-1 rounded-full text-xs border transition-colors",y==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",re.length]}),se.slice(0,6).map(G=>{const V=y===G.id;return D.jsxs("button",{type:"button",onClick:()=>m(V?"all":G.id),className:Je("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs border transition-colors max-w-36",V?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[D.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:G.color}}),D.jsx("span",{className:"truncate",children:G.label})]},G.id)})]}):null,D.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums pl-1",children:["共 ",De.length," 项"]})]})]}),De.length===0?D.jsx("div",{className:"v2-paper-card rounded-2xl px-5 py-10 text-center text-xs text-[var(--ink-muted)]",children:"没有匹配当前筛选条件的概念，可清空搜索或切回「全部」。"}):D.jsx("div",{className:Je("grid grid-cols-1 gap-2.5",Ge?"2xl:grid-cols-2":"lg:grid-cols-2"),children:De.map(G=>{const V=G.id===v,ae=Ae.get(G.id)??0,ke=aa(G),_e=ne[G.id],Qe=_e?.label||G.source_graph_title||(G.domain_id?Nt.get(G.domain_id):void 0)||null,Tt=ia({mentionCount:G.mention_count??1,sourceCount:ke,degree:ae,noteCiteCount:Re.get(G.id)??0,inCuratedBoard:Me.has(G.id)||!!(G.source_graph_id&&He.has(G.source_graph_id))}),Dt=tr(G.summary||G.description),Mn=Dt||Lg({communityLabel:Qe,canonicalLabel:G.canonical_label,degree:ae,sourceCount:ke});return D.jsxs("button",{type:"button",onClick:()=>Ce(G),className:Je("v2-paper-card w-full text-left rounded-xl px-4 py-3.5 flex flex-col justify-between gap-2 transition-colors border",V?"border-[var(--accent)] bg-[var(--accent-soft)]":"border-[var(--border-default)] hover:bg-[var(--bg-subtle)]"),children:[D.jsxs("div",{className:"flex items-start justify-between gap-2.5",children:[D.jsxs("div",{className:"min-w-0 flex items-center gap-2",children:[_e?D.jsx("i",{"aria-hidden":"true",className:"h-2 w-2 rotate-45 shrink-0",style:{backgroundColor:_e.color}}):null,D.jsx("p",{className:"text-sm font-medium text-[var(--ink-primary)] truncate",children:G.canonical_label})]}),D.jsx(mn,{variant:Tt.badgeVariant,className:"shrink-0",children:Tt.badgeLabel})]}),D.jsx("p",{className:"text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed",children:Mn}),D.jsxs("div",{className:"flex items-center justify-between gap-2 pt-0.5 text-xs text-[var(--ink-muted)]",children:[D.jsx("span",{className:"truncate",children:Dt&&Qe?Qe:" "}),D.jsxs("span",{className:"tabular-nums shrink-0",children:[Tt.degree," 连线 · ",Tt.mentionCount," 次出现"]})]})]},G.id)})})]})}):D.jsx(kg,{ref:f,data:Sr,dark:u==="dark",domainFilter:y,edgeKindFilter:T,egoDepth:A,timelapseVisibleIds:Er,timelapseHighlightId:R?Ke?.id??null:null,query:j,selectedId:v,pathNodeIds:de?.nodeIds??[],pathEdgeIds:de?.edgeIds??[],insightTierById:zn,onSelect:Ce,onCommunitiesChange:te,onConceptCommunityMapChange:Ue,onFallbackList:()=>Z("list")}),re.length>0&&q==="canvas"?D.jsxs("aside",{"aria-label":"星图图例与搜索",className:Je("absolute top-3.5 right-3.5 z-10 text-[var(--ink-primary)] transition-[width] duration-200",Ee?"w-64 sm:w-72":"w-56 sm:w-64"),style:{maxWidth:"calc(100vw - 1.75rem)"},children:[D.jsxs("div",{"data-glass-container":"true",className:"v2-glass-bar rounded-full w-full h-9 px-2.5 flex items-center gap-1.5",children:[D.jsx(Ja,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] shrink-0","aria-hidden":"true"}),D.jsx("input",{value:j,onChange:G=>U(G.target.value),placeholder:"搜索概念节点…","aria-label":"搜索星图概念",className:"min-w-0 flex-1 bg-transparent text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"}),j?D.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>U(""),className:"kn-liquid-btn h-6 w-6 p-0 shrink-0",children:D.jsx(vn,{className:"h-3 w-3"})}):null,D.jsx("span",{className:"kn-liquid-divider h-4","aria-hidden":"true"}),D.jsx(mt,{label:Ee?"收起星域图例与筛选":"展开星域图例与筛选",side:"bottom",children:D.jsxs("button",{type:"button","aria-label":Ee?"折叠图例":"展开图例","aria-expanded":Ee,"data-active":Ee||y!=="all"||T!=="all"||nt?"true":"false",onClick:()=>Ie(G=>!G),className:"kn-liquid-btn h-7 w-7 p-0 relative shrink-0",children:[Ee?D.jsx(ll,{className:"h-3.5 w-3.5"}):D.jsx(ii,{className:"h-3.5 w-3.5"}),!Ee&&(y!=="all"||T!=="all"||nt)?D.jsx("span",{"aria-hidden":"true",className:"absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[var(--accent)]"}):null]})})]}),ue.length>0?D.jsx("ul",{"data-glass-container":"true",className:"mt-1.5 v2-glass-surface rounded-2xl divide-y divide-[var(--border-default)] max-h-44 overflow-y-auto p-1",children:ue.map(G=>D.jsx("li",{children:D.jsxs("button",{type:"button",onClick:()=>{Ce(G),U("")},className:"w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 transition-colors",children:[D.jsx("span",{className:"truncate",children:G.canonical_label}),D.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums shrink-0",children:G.mention_count??0})]})},G.id))}):null,Ee?D.jsxs("div",{"data-glass-container":"true",className:"mt-2 v2-glass-surface rounded-2xl p-3.5 space-y-3 text-xs v2-spotlight-enter",children:[D.jsxs("div",{className:"space-y-1",children:[D.jsxs("div",{className:"flex items-center justify-between gap-2",children:[D.jsx("span",{className:"reader-serif text-xs font-semibold text-[var(--ink-primary)]",children:"星图概览"}),D.jsxs("div",{className:"flex items-center gap-0.5",children:[D.jsx(mt,{label:"刷新领域聚类",side:"bottom",children:D.jsx("button",{type:"button","aria-label":"刷新领域聚类",disabled:fe,onClick:()=>{$e()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:D.jsx(Kt,{className:Je("h-3.5 w-3.5",fe&&"animate-spin")})})}),D.jsx(mt,{label:"重新加载",side:"bottom",children:D.jsx("button",{type:"button","aria-label":"重新加载星图",disabled:o,onClick:()=>{s()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:D.jsx(Ka,{className:Je("h-3.5 w-3.5",o&&"animate-spin")})})})]})]}),D.jsxs("p",{className:"text-xs leading-relaxed text-[var(--ink-secondary)] tabular-nums",children:["共 ",D.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:Rt})," 颗概念星辰、"," ",D.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:Ne.length})," 条脉络连线与"," ",D.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:se.length})," 片星域。"]}),_t>0&&pt>0?D.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] tabular-nums",children:[D.jsxs("span",{children:["关联网络 ",pt," · 待连线 ",_t]}),D.jsx("button",{type:"button",onClick:()=>{x(G=>{const V=!G;return V&&y.startsWith("isolated-")&&m("all"),V})},className:"text-[var(--accent)] hover:underline shrink-0",children:nt?"展开全部":"仅看关联"})]}):null]}),D.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-2",children:[D.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"星域与状态图例"}),D.jsxs("div",{className:"flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)]",children:[D.jsxs("span",{className:"inline-flex items-center gap-1",children:[D.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--warn)] inline-block"}),"跨资料枢纽"]}),D.jsxs("span",{className:"inline-flex items-center gap-1",children:[D.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--ok)] inline-block"}),"已沉淀"]}),D.jsxs("span",{className:"inline-flex items-center gap-1",children:[D.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border border-[var(--border-strong)] inline-block"}),"已收录"]})]}),se.length>0?D.jsxs("div",{className:"flex flex-wrap gap-1 pt-0.5 max-h-24 overflow-y-auto",children:[D.jsxs("button",{type:"button",onClick:()=>m("all"),className:Je("px-2 py-0.5 rounded-full text-xs border transition-colors",y==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",Rt]}),se.slice(0,10).map(G=>{const V=y===G.id;return D.jsxs("button",{type:"button",onClick:()=>m(V?"all":G.id),className:Je("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors max-w-36",V?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[D.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:G.color}}),D.jsx("span",{className:"truncate",children:G.label}),D.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:G.count})]},G.id)})]}):null]}),D.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-1.5",children:[D.jsxs("div",{className:"flex items-center justify-between",children:[D.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"关系边筛选"}),T!=="all"?D.jsx("button",{type:"button",onClick:()=>E("all"),className:"text-xs text-[var(--accent)] hover:underline",children:"显示全部"}):null]}),D.jsxs("button",{type:"button","aria-pressed":T==="directed",onClick:()=>E(G=>G==="directed"?"all":"directed"),className:Je("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",T==="directed"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[D.jsxs("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:[D.jsx("line",{x1:"1",y1:"5",x2:"19",y2:"5",stroke:ur.directed,strokeWidth:"1.8"}),D.jsx("polygon",{points:"18,2 25,5 18,8",fill:ur.directed})]}),D.jsx("span",{children:"A 指向 B（前置 / 因果 / 支撑）"})]}),D.jsxs("button",{type:"button","aria-pressed":T==="undirected",onClick:()=>E(G=>G==="undirected"?"all":"undirected"),className:Je("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",T==="undirected"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[D.jsx("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:D.jsx("line",{x1:"1",y1:"5",x2:"24",y2:"5",stroke:ur.undirected,strokeWidth:"1.8"})}),D.jsx("span",{children:"A 与 B 关联 / 跨篇共现"})]})]})]}):null]}):null,re.length>0&&q==="canvas"?D.jsx("div",{className:"pointer-events-none absolute top-3.5 left-1/2 -translate-x-1/2 z-10 hidden sm:flex justify-center px-3",children:(()=>{const G=y!=="all"?se.find(Qe=>Qe.id===y):null,V=!!(de&&de.nodeIds.length>0),ae=!!(Ge&&!R&&!V),ke=!!(R||V||ae||G),_e=R?`生长回放 · ${at}/${rt.length}`:V&&de?`路径视图 · ${de.nodeIds.length} 个概念`:ae&&Ge?`局部邻域 · 「${Ge.canonical_label}」(${A}跳)`:G?`领域视图 · ${G.label}`:`全库星图 · ${Rt} 概念`;return D.jsxs("div",{"aria-label":"星图当前视角","data-glass-container":"true",className:Je("pointer-events-auto v2-glass-bar rounded-full inline-flex items-center h-8 px-3.5 gap-2 text-xs",ke?"text-[var(--ink-primary)]":"text-[var(--ink-secondary)]"),children:[D.jsx("span",{"aria-hidden":"true",className:Je("h-2 w-2 rounded-full shrink-0",R?"bg-[var(--warm)]":ke?"bg-[var(--accent)]":"bg-[var(--ok)]")}),D.jsx("span",{className:"max-w-64 truncate font-medium tabular-nums",children:_e}),ke?D.jsxs(D.Fragment,{children:[D.jsx("span",{className:"kn-liquid-divider h-3.5","aria-hidden":"true"}),D.jsx("button",{type:"button",onClick:()=>{z(!1),S(!1),H(!1),We(null),Ce(null),m("all"),f.current?.fit()},className:"text-xs font-semibold text-[var(--accent)] hover:underline shrink-0",children:"返回全库"})]}):null]})})()}):null,R&&q==="canvas"&&rt.length>0?D.jsxs("div",{style:{maxWidth:"calc(100% - 2rem)"},className:"pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 v2-spotlight-enter",children:[Ke?D.jsxs("div",{"aria-live":"polite","data-glass-container":"true",className:"pointer-events-auto v2-glass-bar rounded-full inline-flex items-center h-7 px-3 gap-2 text-xs max-w-full",children:[D.jsx(Kt,{className:Je("h-3 w-3 shrink-0",k&&"v2-star-twinkle"),style:{color:Xt?.color??"var(--warm)"}}),D.jsx("span",{className:"font-medium text-[var(--warm)] shrink-0",children:at>=rt.length&&!k?"星图已点亮":"刚刚点亮"}),D.jsx(mt,{label:`定位并查看「${Ke.canonical_label}」`,side:"top",children:D.jsxs("button",{type:"button",onClick:()=>{z(!1),S(!1),Ce(Ke)},className:"reader-serif text-xs font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] truncate max-w-44 sm:max-w-60 transition-colors",children:["「",Ke.canonical_label,"」"]})}),Xt?D.jsxs("span",{className:"hidden sm:inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)] shrink-0 max-w-28",children:[D.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:Xt.color}}),D.jsx("span",{className:"truncate",children:Xt.label})]}):null,Ke.created_at?D.jsx("span",{className:"hidden md:inline text-xs text-[var(--ink-muted)] tabular-nums shrink-0",children:ul(Ke.created_at)}):null,D.jsx("span",{className:"kn-liquid-divider h-3.5","aria-hidden":"true"}),D.jsxs("span",{className:"text-xs font-medium text-[var(--ink-secondary)] tabular-nums shrink-0",children:[at," / ",rt.length]})]}):null,D.jsx(pl,{ariaLabel:"星图生长回放",companion:{icon:D.jsx(vn,{className:"h-4 w-4"}),label:"退出回放",onClick:()=>{z(!1),S(!1)}},children:D.jsxs("div",{style:{width:"min(520px, calc(100vw - 6.5rem))"},className:"flex items-center gap-1.5 sm:gap-2 px-1",children:[D.jsx("button",{type:"button","aria-label":k?"暂停回放":"继续回放","data-primary":"true",onClick:()=>{!k&&at>=rt.length&&M(1),S(G=>!G)},className:"kn-liquid-btn h-8 w-8 p-0 shrink-0",children:k?D.jsx(oi,{className:"h-3.5 w-3.5"}):D.jsx(si,{className:"h-3.5 w-3.5"})}),D.jsx("div",{className:"kn-vernier-track flex-1 min-w-24",children:D.jsx("input",{type:"range","aria-label":"星图生长时间轴",min:1,max:rt.length,value:at,onPointerDown:()=>H(!0),onPointerUp:()=>H(!1),onPointerCancel:()=>H(!1),onBlur:()=>H(!1),onChange:G=>{S(!1),M(Number(G.target.value))},className:"w-full h-3 accent-[var(--accent)] cursor-pointer relative z-10"})}),D.jsx("span",{className:"kn-liquid-divider","aria-hidden":"true"}),D.jsx("div",{role:"group","aria-label":"回放倍速",className:"inline-flex items-center p-0.5 rounded-full bg-[var(--glass-nested-bg)] border border-[var(--border-default)] text-xs tabular-nums shrink-0",children:[.5,1,2].map(G=>D.jsxs("button",{type:"button",onClick:()=>w(G),className:Je("px-1.5 h-6 rounded-full transition-colors",I===G?"bg-[var(--bg-surface)] text-[var(--accent)] font-semibold shadow-xs":"text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"),children:[G,"x"]},G))}),D.jsx("span",{className:"kn-liquid-divider hidden sm:block","aria-hidden":"true"}),D.jsx(mt,{label:P?"已开启镜头跟随点亮星辰":"开启镜头自动跟随",side:"top",children:D.jsx("button",{type:"button","aria-label":"镜头跟随","aria-pressed":P,"data-active":P?"true":"false",onClick:()=>L(G=>!G),className:"kn-liquid-btn h-8 w-8 p-0 shrink-0",children:D.jsx(Dl,{className:"h-3.5 w-3.5"})})}),D.jsx(mt,{label:"重新播放",side:"top",children:D.jsx("button",{type:"button","aria-label":"重新播放",onClick:()=>{M(1),S(!0)},className:"kn-liquid-btn h-8 w-8 p-0 shrink-0",children:D.jsx(dl,{className:"h-3.5 w-3.5"})})})]})})]}):null,re.length>0&&q==="canvas"?D.jsxs("div",{"aria-label":"星图镜头缩放控制","data-glass-container":"true",className:"v2-glass-bar absolute bottom-4 right-4 z-10 rounded-full inline-flex items-center h-9 px-1.5 gap-0.5",children:[D.jsx(mt,{label:"缩小星图",side:"top",children:D.jsx("button",{type:"button","aria-label":"缩小星图",onClick:()=>f.current?.zoomOut(),className:"kn-liquid-btn h-7 w-7 p-0",children:D.jsx(cl,{className:"h-3.5 w-3.5"})})}),D.jsx(mt,{label:"放大星图",side:"top",children:D.jsx("button",{type:"button","aria-label":"放大星图",onClick:()=>f.current?.zoomIn(),className:"kn-liquid-btn h-7 w-7 p-0",children:D.jsx(Qa,{className:"h-3.5 w-3.5"})})}),D.jsx(mt,{label:"适配视野",side:"top",children:D.jsx("button",{type:"button","aria-label":"适配视野",onClick:()=>f.current?.fit(),className:"kn-liquid-btn h-7 w-7 p-0",children:D.jsx(Cl,{className:"h-3.5 w-3.5"})})})]}):null]}),Ge&&le?D.jsxs("aside",{"aria-label":"概念详情","data-side":"right","data-state":"open",className:"v2-sheet-content w-80 shrink-0 border-l border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden",children:[D.jsxs("div",{className:"h-11 px-4 flex items-center justify-between border-b border-[var(--border-default)] shrink-0",children:[D.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念详情"}),D.jsx(mt,{label:"关闭概念详情",side:"left",children:D.jsx("button",{type:"button","aria-label":"关闭概念详情",onClick:()=>Ce(null),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:D.jsx(vn,{className:"h-4 w-4"})})})]}),D.jsxs("div",{className:"flex-1 overflow-y-auto p-4 space-y-4",children:[D.jsxs("div",{className:"space-y-2",children:[D.jsx("h3",{className:"reader-serif text-lg font-semibold text-[var(--ink-primary)] leading-snug",children:Ge.canonical_label}),D.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[Yt?D.jsxs(mn,{variant:"neutral",children:[D.jsx("i",{className:"h-1.5 w-1.5 rotate-45 inline-block shrink-0",style:{backgroundColor:Yt.color}}),D.jsx("span",{className:"truncate max-w-36",children:Yt.label})]}):null,D.jsx(mn,{variant:le.badgeVariant,children:le.badgeLabel}),D.jsxs(mn,{variant:"neutral",className:"tabular-nums",children:["连接度 ",le.degree]})]})]}),D.jsxs("section",{"aria-label":"概念洞察与伴读入口",className:"v2-section-group p-3.5 space-y-3",children:[D.jsxs("div",{className:"grid grid-cols-3 gap-2 text-center",children:[D.jsxs("div",{className:"rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5",children:[D.jsx("p",{className:"text-[11px] text-[var(--ink-muted)]",children:"跨资料频次"}),D.jsx("p",{className:"mt-0.5 text-xs font-semibold tabular-nums text-[var(--ink-primary)]",children:le.sourceCount!=null?`${le.sourceCount} 篇`:`${le.mentionCount} 次`})]}),D.jsxs("div",{className:"rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5",children:[D.jsx("p",{className:"text-[11px] text-[var(--ink-muted)]",children:"沉淀状态"}),D.jsx("p",{className:"mt-0.5 text-xs font-semibold text-[var(--ink-primary)] truncate",children:le.shortLabel})]}),D.jsxs("div",{className:"rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5",children:[D.jsx("p",{className:"text-[11px] text-[var(--ink-muted)]",children:"关联连接度"}),D.jsxs("p",{className:"mt-0.5 text-xs font-semibold tabular-nums text-[var(--ink-primary)]",children:[le.degree," 条"]})]})]}),D.jsx("p",{className:"text-xs text-[var(--ink-muted)] leading-relaxed",children:le.hintText}),D.jsxs("div",{className:"space-y-2",children:[D.jsxs(Gt,{to:`/ask?question=${encodeURIComponent(`请结合我的全部资料，系统梳理「${Ge.canonical_label}」的定义、核心机制、关联概念与原文依据。`)}`,className:"v2-pressable w-full h-9 px-3.5 rounded-full inline-flex items-center justify-center gap-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors",children:[D.jsx(Kt,{className:"h-3.5 w-3.5"}),D.jsx("span",{children:"伴读深挖此概念"}),D.jsx(hl,{className:"h-3.5 w-3.5"})]}),_&&_.mentions.length>0?D.jsxs(Gt,{to:ei({graph:_.mentions[0].graph_id,focus:_.mentions[0].node_id}),className:"v2-pressable w-full h-8 px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:[D.jsx(Cr,{className:"h-3.5 w-3.5 text-[var(--accent)]"}),D.jsx("span",{children:"在白板中定位此概念"})]}):null]})]}),q==="canvas"?D.jsxs("div",{className:"flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1.5",children:[D.jsx("span",{className:"pl-2 text-xs text-[var(--ink-secondary)]",children:"星团聚焦范围"}),D.jsx(ai,{nested:!0,value:String(A),onValueChange:G=>C(Number(G)),ariaLabel:"星团聚焦范围",items:[{value:"1",label:"1 跳邻域"},{value:"2",label:"2 跳邻域"}]})]}):null,(()=>{const G=tr(Ge.summary||Ge.description);return G?D.jsx("p",{className:"text-sm text-[var(--ink-secondary)] leading-relaxed",children:G}):null})(),b?D.jsxs("div",{className:"py-4 flex items-center gap-2 text-xs text-[var(--ink-muted)]",children:[D.jsx(Dr,{className:"h-3.5 w-3.5 animate-spin"}),"加载出处与关联…"]}):_?D.jsxs(D.Fragment,{children:[_.mentions.length>0?D.jsxs("div",{className:"space-y-2",children:[D.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["来源出处（",_.mentions.length,"）"]}),D.jsx("ul",{className:"space-y-1.5",children:_.mentions.map(G=>D.jsx("li",{children:D.jsxs(Gt,{to:ei({graph:G.graph_id,focus:G.node_id}),className:"v2-paper-card block p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors",children:[D.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-primary)]",children:[D.jsx("span",{className:"truncate",children:G.graph_title}),D.jsx(kl,{className:"h-3 w-3 text-[var(--ink-muted)] shrink-0"})]}),(()=>{const V=tr(G.note);return V?D.jsx("p",{className:"mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2",children:V}):null})()]})},`${G.graph_id}-${G.node_id}`))})]}):null,_.links.length>0?D.jsxs("div",{className:"space-y-2",children:[D.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["相连概念（",_.links.length,"）"]}),D.jsx("div",{className:"space-y-1.5",children:_.links.slice(0,12).map(G=>{const V=G.from_concept===Ge.id?G.to_concept:G.from_concept,ae=re.find(ke=>ke.id===V);return ae?D.jsxs("button",{type:"button",onClick:()=>Ce(ae),className:"v2-paper-card v2-pressable w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-xs flex items-center justify-between gap-2",children:[D.jsx("span",{className:"truncate font-medium text-[var(--ink-primary)]",children:ae.canonical_label}),D.jsxs(mn,{variant:"brand",children:[Io(G.relation_type),G.status==="confirmed"?" · 已确认":" · 待确认"]})]},G.id):null})})]}):null]}):null]})]}):null]})]})})}export{ap as default};
