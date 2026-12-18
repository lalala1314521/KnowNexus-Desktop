import{c as ha,a_ as fa,r as re,aY as bo,j as C,J as Us,a$ as js,n as Hs,u as vr,m as $s,b0 as Vs,am as za,D as qs,B as gt,as as mr,X as hn,L as br,K as Ma,g as yr,aC as Xs,q as Ys,z as Nt,S as fn,P as Wa,v as Ba,d as Xe,R as Ks,b1 as Zs,a3 as Qs,E as Js,O as el,b2 as tl,A as nl,az as Oa,e as Ua}from"./index-CPvMR7oK.js";import{B as gn}from"./Badge-Uy3mgqMA.js";import{G as rl}from"./EmptyIllustrations-CKqcxCXJ.js";import{P as al,a as il,b as ol}from"./Popover-CIaF3lY_.js";import{C as ja}from"./Select-DXoOgHBR.js";import{A as Ha}from"./Tabs-iXF63vkT.js";import{T as sl,S as st}from"./Tooltip-CSnhCTj-.js";import{u as ll}from"./boardStore-DGrAhUhz.js";import{m as Fn}from"./motion-3twM8f49.js";import{L as ul}from"./list-DfyAUw1R.js";import{C as dl}from"./crosshair-CMh5QYIu.js";import{M as cl}from"./maximize-2-DL--S7-Y.js";import{E as hl}from"./external-link-BnndhD4-.js";import"./index-XMMbYH8p.js";import"./index-tADhmMbp.js";import"./index-DP2J5mph.js";import"./index-mJkn80Hx.js";import"./check-BFfosiYw.js";import"./boardOverlayUtils-Du6wOeca.js";const yo={name:"pause",size:24,node:[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1",key:"kaeet6"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1",key:"1wsw3u"}]]};yo.node;const $a=ha(yo);const xo={name:"play",size:24,node:[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",key:"10ikf1"}]]};xo.node;const Va=ha(xo);const _o={name:"route",size:24,node:[["path",{d:"M9 5h8.5a1 1 0 010 7h-11a1 1 0 000 7H15",key:"1r1aam"}],["circle",{cx:"18",cy:"19",r:"3",key:"1xt0gg"}],["circle",{cx:"6",cy:"5",r:"3",key:"151irh"}]]};_o.node;const fl=ha(_o);var Nn={exports:{}},qa;function gl(){if(qa)return Nn.exports;qa=1;var r=typeof Reflect=="object"?Reflect:null,n=r&&typeof r.apply=="function"?r.apply:function(y,T,E){return Function.prototype.apply.call(y,T,E)},t;r&&typeof r.ownKeys=="function"?t=r.ownKeys:Object.getOwnPropertySymbols?t=function(y){return Object.getOwnPropertyNames(y).concat(Object.getOwnPropertySymbols(y))}:t=function(y){return Object.getOwnPropertyNames(y)};function e(p){console&&console.warn&&console.warn(p)}var a=Number.isNaN||function(y){return y!==y};function i(){i.init.call(this)}Nn.exports=i,Nn.exports.once=g,i.EventEmitter=i,i.prototype._events=void 0,i.prototype._eventsCount=0,i.prototype._maxListeners=void 0;var s=10;function o(p){if(typeof p!="function")throw new TypeError('The "listener" argument must be of type Function. Received type '+typeof p)}Object.defineProperty(i,"defaultMaxListeners",{enumerable:!0,get:function(){return s},set:function(p){if(typeof p!="number"||p<0||a(p))throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received '+p+".");s=p}}),i.init=function(){(this._events===void 0||this._events===Object.getPrototypeOf(this)._events)&&(this._events=Object.create(null),this._eventsCount=0),this._maxListeners=this._maxListeners||void 0},i.prototype.setMaxListeners=function(y){if(typeof y!="number"||y<0||a(y))throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received '+y+".");return this._maxListeners=y,this};function l(p){return p._maxListeners===void 0?i.defaultMaxListeners:p._maxListeners}i.prototype.getMaxListeners=function(){return l(this)},i.prototype.emit=function(y){for(var T=[],E=1;E<arguments.length;E++)T.push(arguments[E]);var A=y==="error",D=this._events;if(D!==void 0)A=A&&D.error===void 0;else if(!A)return!1;if(A){var R;if(T.length>0&&(R=T[0]),R instanceof Error)throw R;var G=new Error("Unhandled error."+(R?" ("+R.message+")":""));throw G.context=R,G}var k=D[y];if(k===void 0)return!1;if(typeof k=="function")n(k,this,T);else for(var S=k.length,N=v(k,S),E=0;E<S;++E)n(N[E],this,T);return!0};function u(p,y,T,E){var A,D,R;if(o(T),D=p._events,D===void 0?(D=p._events=Object.create(null),p._eventsCount=0):(D.newListener!==void 0&&(p.emit("newListener",y,T.listener?T.listener:T),D=p._events),R=D[y]),R===void 0)R=D[y]=T,++p._eventsCount;else if(typeof R=="function"?R=D[y]=E?[T,R]:[R,T]:E?R.unshift(T):R.push(T),A=l(p),A>0&&R.length>A&&!R.warned){R.warned=!0;var G=new Error("Possible EventEmitter memory leak detected. "+R.length+" "+String(y)+" listeners added. Use emitter.setMaxListeners() to increase limit");G.name="MaxListenersExceededWarning",G.emitter=p,G.type=y,G.count=R.length,e(G)}return p}i.prototype.addListener=function(y,T){return u(this,y,T,!1)},i.prototype.on=i.prototype.addListener,i.prototype.prependListener=function(y,T){return u(this,y,T,!0)};function d(){if(!this.fired)return this.target.removeListener(this.type,this.wrapFn),this.fired=!0,arguments.length===0?this.listener.call(this.target):this.listener.apply(this.target,arguments)}function c(p,y,T){var E={fired:!1,wrapFn:void 0,target:p,type:y,listener:T},A=d.bind(E);return A.listener=T,E.wrapFn=A,A}i.prototype.once=function(y,T){return o(T),this.on(y,c(this,y,T)),this},i.prototype.prependOnceListener=function(y,T){return o(T),this.prependListener(y,c(this,y,T)),this},i.prototype.removeListener=function(y,T){var E,A,D,R,G;if(o(T),A=this._events,A===void 0)return this;if(E=A[y],E===void 0)return this;if(E===T||E.listener===T)--this._eventsCount===0?this._events=Object.create(null):(delete A[y],A.removeListener&&this.emit("removeListener",y,E.listener||T));else if(typeof E!="function"){for(D=-1,R=E.length-1;R>=0;R--)if(E[R]===T||E[R].listener===T){G=E[R].listener,D=R;break}if(D<0)return this;D===0?E.shift():_(E,D),E.length===1&&(A[y]=E[0]),A.removeListener!==void 0&&this.emit("removeListener",y,G||T)}return this},i.prototype.off=i.prototype.removeListener,i.prototype.removeAllListeners=function(y){var T,E,A;if(E=this._events,E===void 0)return this;if(E.removeListener===void 0)return arguments.length===0?(this._events=Object.create(null),this._eventsCount=0):E[y]!==void 0&&(--this._eventsCount===0?this._events=Object.create(null):delete E[y]),this;if(arguments.length===0){var D=Object.keys(E),R;for(A=0;A<D.length;++A)R=D[A],R!=="removeListener"&&this.removeAllListeners(R);return this.removeAllListeners("removeListener"),this._events=Object.create(null),this._eventsCount=0,this}if(T=E[y],typeof T=="function")this.removeListener(y,T);else if(T!==void 0)for(A=T.length-1;A>=0;A--)this.removeListener(y,T[A]);return this};function h(p,y,T){var E=p._events;if(E===void 0)return[];var A=E[y];return A===void 0?[]:typeof A=="function"?T?[A.listener||A]:[A]:T?b(A):v(A,A.length)}i.prototype.listeners=function(y){return h(this,y,!0)},i.prototype.rawListeners=function(y){return h(this,y,!1)},i.listenerCount=function(p,y){return typeof p.listenerCount=="function"?p.listenerCount(y):f.call(p,y)},i.prototype.listenerCount=f;function f(p){var y=this._events;if(y!==void 0){var T=y[p];if(typeof T=="function")return 1;if(T!==void 0)return T.length}return 0}i.prototype.eventNames=function(){return this._eventsCount>0?t(this._events):[]};function v(p,y){for(var T=new Array(y),E=0;E<y;++E)T[E]=p[E];return T}function _(p,y){for(;y+1<p.length;y++)p[y]=p[y+1];p.pop()}function b(p){for(var y=new Array(p.length),T=0;T<y.length;++T)y[T]=p[T].listener||p[T];return y}function g(p,y){return new Promise(function(T,E){function A(R){p.removeListener(y,D),E(R)}function D(){typeof p.removeListener=="function"&&p.removeListener("error",A),T([].slice.call(arguments))}m(p,y,D,{once:!0}),y!=="error"&&x(p,A,{once:!0})})}function x(p,y,T){typeof p.on=="function"&&m(p,"error",y,T)}function m(p,y,T,E){if(typeof p.on=="function")E.once?p.once(y,T):p.on(y,T);else if(typeof p.addEventListener=="function")p.addEventListener(y,function A(D){E.once&&p.removeEventListener(y,A),T(D)});else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type '+typeof p)}return Nn.exports}var ga=gl();function pl(){const r=arguments[0];for(let n=1,t=arguments.length;n<t;n++)if(arguments[n])for(const e in arguments[n])r[e]=arguments[n][e];return r}let We=pl;typeof Object.assign=="function"&&(We=Object.assign);function rt(r,n,t,e){const a=r._nodes.get(n);let i=null;return a&&(e==="mixed"?i=a.out&&a.out[t]||a.undirected&&a.undirected[t]:e==="directed"?i=a.out&&a.out[t]:i=a.undirected&&a.undirected[t]),i}function je(r){return typeof r=="object"&&r!==null}function To(r){let n;for(n in r)return!1;return!0}function tt(r,n,t){Object.defineProperty(r,n,{enumerable:!1,configurable:!1,writable:!0,value:t})}function lt(r,n,t){const e={enumerable:!0,configurable:!0};typeof t=="function"?e.get=t:(e.value=t,e.writable=!1),Object.defineProperty(r,n,e)}function Xa(r){return!(!je(r)||r.attributes&&!Array.isArray(r.attributes))}function vl(){let r=Math.floor(Math.random()*256)&255;return()=>r++}function xt(){const r=arguments;let n=null,t=-1;return{[Symbol.iterator](){return this},next(){let e=null;do{if(n===null){if(t++,t>=r.length)return{done:!0};n=r[t][Symbol.iterator]()}if(e=n.next(),e.done){n=null;continue}break}while(!0);return e}}}function an(){return{[Symbol.iterator](){return this},next(){return{done:!0}}}}class pa extends Error{constructor(n){super(),this.name="GraphError",this.message=n}}class te extends pa{constructor(n){super(n),this.name="InvalidArgumentsGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,te.prototype.constructor)}}class K extends pa{constructor(n){super(n),this.name="NotFoundGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,K.prototype.constructor)}}class oe extends pa{constructor(n){super(n),this.name="UsageGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,oe.prototype.constructor)}}function So(r,n){this.key=r,this.attributes=n,this.clear()}So.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.undirectedDegree=0,this.undirectedLoops=0,this.directedLoops=0,this.in={},this.out={},this.undirected={}};function Eo(r,n){this.key=r,this.attributes=n,this.clear()}Eo.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.directedLoops=0,this.in={},this.out={}};function wo(r,n){this.key=r,this.attributes=n,this.clear()}wo.prototype.clear=function(){this.undirectedDegree=0,this.undirectedLoops=0,this.undirected={}};function on(r,n,t,e,a){this.key=n,this.attributes=a,this.undirected=r,this.source=t,this.target=e}on.prototype.attach=function(){let r="out",n="in";this.undirected&&(r=n="undirected");const t=this.source.key,e=this.target.key;this.source[r][e]=this,!(this.undirected&&t===e)&&(this.target[n][t]=this)};on.prototype.attachMulti=function(){let r="out",n="in";const t=this.source.key,e=this.target.key;this.undirected&&(r=n="undirected");const a=this.source[r],i=a[e];if(typeof i>"u"){a[e]=this,this.undirected&&t===e||(this.target[n][t]=this);return}i.previous=this,this.next=i,a[e]=this,this.target[n][t]=this};on.prototype.detach=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),delete this.source[t][n],delete this.target[e][r]};on.prototype.detachMulti=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),this.previous===void 0?this.next===void 0?(delete this.source[t][n],delete this.target[e][r]):(this.next.previous=void 0,this.source[t][n]=this.next,this.target[e][r]=this.next):(this.previous.next=this.next,this.next!==void 0&&(this.next.previous=this.previous))};const Ao=0,Ro=1,ml=2,Do=3;function _t(r,n,t,e,a,i,s){let o,l,u,d;if(e=""+e,t===Ao){if(o=r._nodes.get(e),!o)throw new K(`Graph.${n}: could not find the "${e}" node in the graph.`);u=a,d=i}else if(t===Do){if(a=""+a,l=r._edges.get(a),!l)throw new K(`Graph.${n}: could not find the "${a}" edge in the graph.`);const c=l.source.key,h=l.target.key;if(e===c)o=l.target;else if(e===h)o=l.source;else throw new K(`Graph.${n}: the "${e}" node is not attached to the "${a}" edge (${c}, ${h}).`);u=i,d=s}else{if(l=r._edges.get(e),!l)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`);t===Ro?o=l.source:o=l.target,u=a,d=i}return[o,u,d]}function bl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=_t(this,n,t,e,a,i);return s.attributes[o]}}function yl(r,n,t){r.prototype[n]=function(e,a){const[i]=_t(this,n,t,e,a);return i.attributes}}function xl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=_t(this,n,t,e,a,i);return s.attributes.hasOwnProperty(o)}}function _l(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=_t(this,n,t,e,a,i,s);return o.attributes[l]=u,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function Tl(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=_t(this,n,t,e,a,i,s);if(typeof u!="function")throw new te(`Graph.${n}: updater should be a function.`);const d=o.attributes,c=u(d[l]);return d[l]=c,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function Sl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=_t(this,n,t,e,a,i);return delete s.attributes[o],this.emit("nodeAttributesUpdated",{key:s.key,type:"remove",attributes:s.attributes,name:o}),this}}function El(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=_t(this,n,t,e,a,i);if(!je(o))throw new te(`Graph.${n}: provided attributes are not a plain object.`);return s.attributes=o,this.emit("nodeAttributesUpdated",{key:s.key,type:"replace",attributes:s.attributes}),this}}function wl(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=_t(this,n,t,e,a,i);if(!je(o))throw new te(`Graph.${n}: provided attributes are not a plain object.`);return We(s.attributes,o),this.emit("nodeAttributesUpdated",{key:s.key,type:"merge",attributes:s.attributes,data:o}),this}}function Al(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=_t(this,n,t,e,a,i);if(typeof o!="function")throw new te(`Graph.${n}: provided updater is not a function.`);return s.attributes=o(s.attributes),this.emit("nodeAttributesUpdated",{key:s.key,type:"update",attributes:s.attributes}),this}}const Rl=[{name:r=>`get${r}Attribute`,attacher:bl},{name:r=>`get${r}Attributes`,attacher:yl},{name:r=>`has${r}Attribute`,attacher:xl},{name:r=>`set${r}Attribute`,attacher:_l},{name:r=>`update${r}Attribute`,attacher:Tl},{name:r=>`remove${r}Attribute`,attacher:Sl},{name:r=>`replace${r}Attributes`,attacher:El},{name:r=>`merge${r}Attributes`,attacher:wl},{name:r=>`update${r}Attributes`,attacher:Al}];function Dl(r){Rl.forEach(function({name:n,attacher:t}){t(r,n("Node"),Ao),t(r,n("Source"),Ro),t(r,n("Target"),ml),t(r,n("Opposite"),Do)})}function Cl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new oe(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new oe(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=rt(this,s,o,t),!i)throw new K(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new oe(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes[a]}}function kl(r,n,t){r.prototype[n]=function(e){let a;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new oe(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>1){if(this.multi)throw new oe(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const i=""+e,s=""+arguments[1];if(a=rt(this,i,s,t),!a)throw new K(`Graph.${n}: could not find an edge for the given path ("${i}" - "${s}").`)}else{if(t!=="mixed")throw new oe(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,a=this._edges.get(e),!a)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return a.attributes}}function Ll(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new oe(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new oe(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=rt(this,s,o,t),!i)throw new K(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new oe(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes.hasOwnProperty(a)}}function Pl(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new oe(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new oe(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=rt(this,o,l,t),!s)throw new K(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new oe(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return s.attributes[a]=i,this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function Il(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new oe(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new oe(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=rt(this,o,l,t),!s)throw new K(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new oe(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof i!="function")throw new te(`Graph.${n}: updater should be a function.`);return s.attributes[a]=i(s.attributes[a]),this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function Fl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new oe(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new oe(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=rt(this,s,o,t),!i)throw new K(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new oe(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return delete i.attributes[a],this.emit("edgeAttributesUpdated",{key:i.key,type:"remove",attributes:i.attributes,name:a}),this}}function Nl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new oe(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new oe(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=rt(this,s,o,t),!i)throw new K(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new oe(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!je(a))throw new te(`Graph.${n}: provided attributes are not a plain object.`);return i.attributes=a,this.emit("edgeAttributesUpdated",{key:i.key,type:"replace",attributes:i.attributes}),this}}function Gl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new oe(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new oe(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=rt(this,s,o,t),!i)throw new K(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new oe(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!je(a))throw new te(`Graph.${n}: provided attributes are not a plain object.`);return We(i.attributes,a),this.emit("edgeAttributesUpdated",{key:i.key,type:"merge",attributes:i.attributes,data:a}),this}}function zl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new oe(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new oe(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=rt(this,s,o,t),!i)throw new K(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new oe(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new K(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof a!="function")throw new te(`Graph.${n}: provided updater is not a function.`);return i.attributes=a(i.attributes),this.emit("edgeAttributesUpdated",{key:i.key,type:"update",attributes:i.attributes}),this}}const Ml=[{name:r=>`get${r}Attribute`,attacher:Cl},{name:r=>`get${r}Attributes`,attacher:kl},{name:r=>`has${r}Attribute`,attacher:Ll},{name:r=>`set${r}Attribute`,attacher:Pl},{name:r=>`update${r}Attribute`,attacher:Il},{name:r=>`remove${r}Attribute`,attacher:Fl},{name:r=>`replace${r}Attributes`,attacher:Nl},{name:r=>`merge${r}Attributes`,attacher:Gl},{name:r=>`update${r}Attributes`,attacher:zl}];function Wl(r){Ml.forEach(function({name:n,attacher:t}){t(r,n("Edge"),"mixed"),t(r,n("DirectedEdge"),"directed"),t(r,n("UndirectedEdge"),"undirected")})}const Bl=[{name:"edges",type:"mixed"},{name:"inEdges",type:"directed",direction:"in"},{name:"outEdges",type:"directed",direction:"out"},{name:"inboundEdges",type:"mixed",direction:"in"},{name:"outboundEdges",type:"mixed",direction:"out"},{name:"directedEdges",type:"directed"},{name:"undirectedEdges",type:"undirected"}];function Ol(r,n,t,e){let a=!1;for(const i in n){if(i===e)continue;const s=n[i];if(a=t(s.key,s.attributes,s.source.key,s.target.key,s.source.attributes,s.target.attributes,s.undirected),r&&a)return s.key}}function Ul(r,n,t,e){let a,i,s,o=!1;for(const l in n)if(l!==e){a=n[l];do{if(i=a.source,s=a.target,o=t(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected),r&&o)return a.key;a=a.next}while(a!==void 0)}}function xr(r,n){const t=Object.keys(r),e=t.length;let a,i=0;return{[Symbol.iterator](){return this},next(){do if(a)a=a.next;else{if(i>=e)return{done:!0};const s=t[i++];if(s===n){a=void 0;continue}a=r[s]}while(!a);return{done:!1,value:{edge:a.key,attributes:a.attributes,source:a.source.key,target:a.target.key,sourceAttributes:a.source.attributes,targetAttributes:a.target.attributes,undirected:a.undirected}}}}}function jl(r,n,t,e){const a=n[t];if(!a)return;const i=a.source,s=a.target;if(e(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected)&&r)return a.key}function Hl(r,n,t,e){let a=n[t];if(!a)return;let i=!1;do{if(i=e(a.key,a.attributes,a.source.key,a.target.key,a.source.attributes,a.target.attributes,a.undirected),r&&i)return a.key;a=a.next}while(a!==void 0)}function _r(r,n){let t=r[n];if(t.next!==void 0)return{[Symbol.iterator](){return this},next(){if(!t)return{done:!0};const a={edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected};return t=t.next,{done:!1,value:a}}};let e=!1;return{[Symbol.iterator](){return this},next(){return e===!0?{done:!0}:(e=!0,{done:!1,value:{edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected}})}}}function $l(r,n){if(r.size===0)return[];if(n==="mixed"||n===r.type)return Array.from(r._edges.keys());const t=n==="undirected"?r.undirectedSize:r.directedSize,e=new Array(t),a=n==="undirected",i=r._edges.values();let s=0,o,l;for(;o=i.next(),o.done!==!0;)l=o.value,l.undirected===a&&(e[s++]=l.key);return e}function Co(r,n,t,e){if(n.size===0)return;const a=t!=="mixed"&&t!==n.type,i=t==="undirected";let s,o,l=!1;const u=n._edges.values();for(;s=u.next(),s.done!==!0;){if(o=s.value,a&&o.undirected!==i)continue;const{key:d,attributes:c,source:h,target:f}=o;if(l=e(d,c,h.key,f.key,h.attributes,f.attributes,o.undirected),r&&l)return d}}function Vl(r,n){if(r.size===0)return an();const t=n!=="mixed"&&n!==r.type,e=n==="undirected",a=r._edges.values();return{[Symbol.iterator](){return this},next(){let i,s;for(;;){if(i=a.next(),i.done)return i;if(s=i.value,!(t&&s.undirected!==e))break}return{value:{edge:s.key,attributes:s.attributes,source:s.source.key,target:s.target.key,sourceAttributes:s.source.attributes,targetAttributes:s.target.attributes,undirected:s.undirected},done:!1}}}}function va(r,n,t,e,a,i){const s=n?Ul:Ol;let o;if(t!=="undirected"&&(e!=="out"&&(o=s(r,a.in,i),r&&o)||e!=="in"&&(o=s(r,a.out,i,e?void 0:a.key),r&&o))||t!=="directed"&&(o=s(r,a.undirected,i),r&&o))return o}function ql(r,n,t,e){const a=[];return va(!1,r,n,t,e,function(i){a.push(i)}),a}function Xl(r,n,t){let e=an();return r!=="undirected"&&(n!=="out"&&typeof t.in<"u"&&(e=xt(e,xr(t.in))),n!=="in"&&typeof t.out<"u"&&(e=xt(e,xr(t.out,n?void 0:t.key)))),r!=="directed"&&typeof t.undirected<"u"&&(e=xt(e,xr(t.undirected))),e}function ma(r,n,t,e,a,i,s){const o=t?Hl:jl;let l;if(n!=="undirected"&&(typeof a.in<"u"&&e!=="out"&&(l=o(r,a.in,i,s),r&&l)||typeof a.out<"u"&&e!=="in"&&(e||a.key!==i)&&(l=o(r,a.out,i,s),r&&l))||n!=="directed"&&typeof a.undirected<"u"&&(l=o(r,a.undirected,i,s),r&&l))return l}function Yl(r,n,t,e,a){const i=[];return ma(!1,r,n,t,e,a,function(s){i.push(s)}),i}function Kl(r,n,t,e){let a=an();return r!=="undirected"&&(typeof t.in<"u"&&n!=="out"&&e in t.in&&(a=xt(a,_r(t.in,e))),typeof t.out<"u"&&n!=="in"&&e in t.out&&(n||t.key!==e)&&(a=xt(a,_r(t.out,e)))),r!=="directed"&&typeof t.undirected<"u"&&e in t.undirected&&(a=xt(a,_r(t.undirected,e))),a}function Zl(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i,s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];if(!arguments.length)return $l(this,e);if(arguments.length===1){i=""+i;const o=this._nodes.get(i);if(typeof o>"u")throw new K(`Graph.${t}: could not find the "${i}" node in the graph.`);return ql(this.multi,e==="mixed"?this.type:e,a,o)}if(arguments.length===2){i=""+i,s=""+s;const o=this._nodes.get(i);if(!o)throw new K(`Graph.${t}:  could not find the "${i}" source node in the graph.`);if(!this._nodes.has(s))throw new K(`Graph.${t}:  could not find the "${s}" target node in the graph.`);return Yl(e,this.multi,a,o,s)}throw new te(`Graph.${t}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function Ql(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d,c){if(!(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)){if(arguments.length===1)return c=u,Co(!1,this,e,c);if(arguments.length===2){u=""+u,c=d;const h=this._nodes.get(u);if(typeof h>"u")throw new K(`Graph.${i}: could not find the "${u}" node in the graph.`);return va(!1,this.multi,e==="mixed"?this.type:e,a,h,c)}if(arguments.length===3){u=""+u,d=""+d;const h=this._nodes.get(u);if(!h)throw new K(`Graph.${i}:  could not find the "${u}" source node in the graph.`);if(!this._nodes.has(d))throw new K(`Graph.${i}:  could not find the "${d}" target node in the graph.`);return ma(!1,e,this.multi,a,h,d,c)}throw new te(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)}};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop();let c;if(u.length===0){let h=0;e!=="directed"&&(h+=this.undirectedSize),e!=="undirected"&&(h+=this.directedSize),c=new Array(h);let f=0;u.push((v,_,b,g,x,m,p)=>{c[f++]=d(v,_,b,g,x,m,p)})}else c=[],u.push((h,f,v,_,b,g,x)=>{c.push(d(h,f,v,_,b,g,x))});return this[i].apply(this,u),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop(),c=[];return u.push((h,f,v,_,b,g,x)=>{d(h,f,v,_,b,g,x)&&c.push(h)}),this[i].apply(this,u),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(){let u=Array.prototype.slice.call(arguments);if(u.length<2||u.length>4)throw new te(`Graph.${l}: invalid number of arguments (expecting 2, 3 or 4 and got ${u.length}).`);if(typeof u[u.length-1]=="function"&&typeof u[u.length-2]!="function")throw new te(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let d,c;u.length===2?(d=u[0],c=u[1],u=[]):u.length===3?(d=u[1],c=u[2],u=[u[0]]):u.length===4&&(d=u[2],c=u[3],u=[u[0],u[1]]);let h=c;return u.push((f,v,_,b,g,x,m)=>{h=d(h,f,v,_,b,g,x,m)}),this[i].apply(this,u),h}}function Jl(r,n){const{name:t,type:e,direction:a}=n,i="find"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(l,u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return!1;if(arguments.length===1)return d=l,Co(!0,this,e,d);if(arguments.length===2){l=""+l,d=u;const c=this._nodes.get(l);if(typeof c>"u")throw new K(`Graph.${i}: could not find the "${l}" node in the graph.`);return va(!0,this.multi,e==="mixed"?this.type:e,a,c,d)}if(arguments.length===3){l=""+l,u=""+u;const c=this._nodes.get(l);if(!c)throw new K(`Graph.${i}:  could not find the "${l}" source node in the graph.`);if(!this._nodes.has(u))throw new K(`Graph.${i}:  could not find the "${u}" target node in the graph.`);return ma(!0,e,this.multi,a,c,u,d)}throw new te(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)};const s="some"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[s]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,f,v,_,b,g)=>u(c,h,f,v,_,b,g)),!!this[i].apply(this,l)};const o="every"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[o]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,f,v,_,b,g)=>!u(c,h,f,v,_,b,g)),!this[i].apply(this,l)}}function eu(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s,o){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return an();if(!arguments.length)return Vl(this,e);if(arguments.length===1){s=""+s;const l=this._nodes.get(s);if(!l)throw new K(`Graph.${i}: could not find the "${s}" node in the graph.`);return Xl(e,a,l)}if(arguments.length===2){s=""+s,o=""+o;const l=this._nodes.get(s);if(!l)throw new K(`Graph.${i}:  could not find the "${s}" source node in the graph.`);if(!this._nodes.has(o))throw new K(`Graph.${i}:  could not find the "${o}" target node in the graph.`);return Kl(e,a,l,o)}throw new te(`Graph.${i}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function tu(r){Bl.forEach(n=>{Zl(r,n),Ql(r,n),Jl(r,n),eu(r,n)})}const nu=[{name:"neighbors",type:"mixed"},{name:"inNeighbors",type:"directed",direction:"in"},{name:"outNeighbors",type:"directed",direction:"out"},{name:"inboundNeighbors",type:"mixed",direction:"in"},{name:"outboundNeighbors",type:"mixed",direction:"out"},{name:"directedNeighbors",type:"directed"},{name:"undirectedNeighbors",type:"undirected"}];function sr(){this.A=null,this.B=null}sr.prototype.wrap=function(r){this.A===null?this.A=r:this.B===null&&(this.B=r)};sr.prototype.has=function(r){return this.A!==null&&r in this.A||this.B!==null&&r in this.B};function pn(r,n,t,e,a){for(const i in e){const s=e[i],o=s.source,l=s.target,u=o===t?l:o;if(n&&n.has(u.key))continue;const d=a(u.key,u.attributes);if(r&&d)return u.key}}function ba(r,n,t,e,a){if(n!=="mixed"){if(n==="undirected")return pn(r,null,e,e.undirected,a);if(typeof t=="string")return pn(r,null,e,e[t],a)}const i=new sr;let s;if(n!=="undirected"){if(t!=="out"){if(s=pn(r,null,e,e.in,a),r&&s)return s;i.wrap(e.in)}if(t!=="in"){if(s=pn(r,i,e,e.out,a),r&&s)return s;i.wrap(e.out)}}if(n!=="directed"&&(s=pn(r,i,e,e.undirected,a),r&&s))return s}function ru(r,n,t){if(r!=="mixed"){if(r==="undirected")return Object.keys(t.undirected);if(typeof n=="string")return Object.keys(t[n])}const e=[];return ba(!1,r,n,t,function(a){e.push(a)}),e}function vn(r,n,t){const e=Object.keys(t),a=e.length;let i=0;return{[Symbol.iterator](){return this},next(){let s=null;do{if(i>=a)return r&&r.wrap(t),{done:!0};const o=t[e[i++]],l=o.source,u=o.target;if(s=l===n?u:l,r&&r.has(s.key)){s=null;continue}}while(s===null);return{done:!1,value:{neighbor:s.key,attributes:s.attributes}}}}}function au(r,n,t){if(r!=="mixed"){if(r==="undirected")return vn(null,t,t.undirected);if(typeof n=="string")return vn(null,t,t[n])}let e=an();const a=new sr;return r!=="undirected"&&(n!=="out"&&(e=xt(e,vn(a,t,t.in))),n!=="in"&&(e=xt(e,vn(a,t,t.out)))),r!=="directed"&&(e=xt(e,vn(a,t,t.undirected))),e}function iu(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];i=""+i;const s=this._nodes.get(i);if(typeof s>"u")throw new K(`Graph.${t}: could not find the "${i}" node in the graph.`);return ru(e==="mixed"?this.type:e,a,s)}}function ou(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new K(`Graph.${i}: could not find the "${u}" node in the graph.`);ba(!1,e==="mixed"?this.type:e,a,c,d)};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(u,d){const c=[];return this[i](u,(h,f)=>{c.push(d(h,f))}),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(u,d){const c=[];return this[i](u,(h,f)=>{d(h,f)&&c.push(h)}),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(u,d,c){if(arguments.length<3)throw new te(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let h=c;return this[i](u,(f,v)=>{h=d(h,f,v)}),h}}function su(r,n){const{name:t,type:e,direction:a}=n,i=t[0].toUpperCase()+t.slice(1,-1),s="find"+i;r.prototype[s]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new K(`Graph.${s}: could not find the "${u}" node in the graph.`);return ba(!0,e==="mixed"?this.type:e,a,c,d)};const o="some"+i;r.prototype[o]=function(u,d){return!!this[s](u,d)};const l="every"+i;r.prototype[l]=function(u,d){return!this[s](u,(h,f)=>!d(h,f))}}function lu(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return an();s=""+s;const o=this._nodes.get(s);if(typeof o>"u")throw new K(`Graph.${i}: could not find the "${s}" node in the graph.`);return au(e==="mixed"?this.type:e,a,o)}}function uu(r){nu.forEach(n=>{iu(r,n),ou(r,n),su(r,n),lu(r,n)})}function Gn(r,n,t,e,a){const i=e._nodes.values(),s=e.type;let o,l,u,d,c,h;for(;o=i.next(),o.done!==!0;){let f=!1;if(l=o.value,s!=="undirected"){d=l.out;for(u in d){c=d[u];do h=c.target,f=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}if(s!=="directed"){d=l.undirected;for(u in d)if(!(n&&l.key>u)){c=d[u];do h=c.target,h.key!==u&&(h=c.source),f=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}t&&!f&&a(l.key,null,l.attributes,null,null,null,null)}}function du(r,n){const t={key:r};return To(n.attributes)||(t.attributes=We({},n.attributes)),t}function cu(r,n,t){const e={key:n,source:t.source.key,target:t.target.key};return To(t.attributes)||(e.attributes=We({},t.attributes)),r==="mixed"&&t.undirected&&(e.undirected=!0),e}function hu(r){if(!je(r))throw new te('Graph.import: invalid serialized node. A serialized node should be a plain object with at least a "key" property.');if(!("key"in r))throw new te("Graph.import: serialized node is missing its key.");if("attributes"in r&&(!je(r.attributes)||r.attributes===null))throw new te("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.")}function fu(r){if(!je(r))throw new te('Graph.import: invalid serialized edge. A serialized edge should be a plain object with at least a "source" & "target" property.');if(!("source"in r))throw new te("Graph.import: serialized edge is missing its source.");if(!("target"in r))throw new te("Graph.import: serialized edge is missing its target.");if("attributes"in r&&(!je(r.attributes)||r.attributes===null))throw new te("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.");if("undirected"in r&&typeof r.undirected!="boolean")throw new te("Graph.import: invalid undirectedness information. Undirected should be boolean or omitted.")}const gu=vl(),pu=new Set(["directed","undirected","mixed"]),Ya=new Set(["domain","_events","_eventsCount","_maxListeners"]),vu=[{name:r=>`${r}Edge`,generateKey:!0},{name:r=>`${r}DirectedEdge`,generateKey:!0,type:"directed"},{name:r=>`${r}UndirectedEdge`,generateKey:!0,type:"undirected"},{name:r=>`${r}EdgeWithKey`},{name:r=>`${r}DirectedEdgeWithKey`,type:"directed"},{name:r=>`${r}UndirectedEdgeWithKey`,type:"undirected"}],mu={allowSelfLoops:!0,multi:!1,type:"mixed"};function bu(r,n,t){if(t&&!je(t))throw new te(`Graph.addNode: invalid attributes. Expecting an object but got "${t}"`);if(n=""+n,t=t||{},r._nodes.has(n))throw new oe(`Graph.addNode: the "${n}" node already exist in the graph.`);const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function Ka(r,n,t){const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function ko(r,n,t,e,a,i,s,o){if(!e&&r.type==="undirected")throw new oe(`Graph.${n}: you cannot add a directed edge to an undirected graph. Use the #.addEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new oe(`Graph.${n}: you cannot add an undirected edge to a directed graph. Use the #.addEdge or #.addDirectedEdge instead.`);if(o&&!je(o))throw new te(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`);if(i=""+i,s=""+s,o=o||{},!r.allowSelfLoops&&i===s)throw new oe(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);const l=r._nodes.get(i),u=r._nodes.get(s);if(!l)throw new K(`Graph.${n}: source node "${i}" not found.`);if(!u)throw new K(`Graph.${n}: target node "${s}" not found.`);const d={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new oe(`Graph.${n}: the "${a}" edge already exists in the graph.`);if(!r.multi&&(e?typeof l.undirected[s]<"u":typeof l.out[s]<"u"))throw new oe(`Graph.${n}: an edge linking "${i}" to "${s}" already exists. If you really want to add multiple edges linking those nodes, you should create a multi graph by using the 'multi' option.`);const c=new on(e,a,l,u,o);r._edges.set(a,c);const h=i===s;return e?(l.undirectedDegree++,u.undirectedDegree++,h&&(l.undirectedLoops++,r._undirectedSelfLoopCount++)):(l.outDegree++,u.inDegree++,h&&(l.directedLoops++,r._directedSelfLoopCount++)),r.multi?c.attachMulti():c.attach(),e?r._undirectedSize++:r._directedSize++,d.key=a,r.emit("edgeAdded",d),a}function yu(r,n,t,e,a,i,s,o,l){if(!e&&r.type==="undirected")throw new oe(`Graph.${n}: you cannot merge/update a directed edge to an undirected graph. Use the #.mergeEdge/#.updateEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new oe(`Graph.${n}: you cannot merge/update an undirected edge to a directed graph. Use the #.mergeEdge/#.updateEdge or #.addDirectedEdge instead.`);if(o){if(l){if(typeof o!="function")throw new te(`Graph.${n}: invalid updater function. Expecting a function but got "${o}"`)}else if(!je(o))throw new te(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`)}i=""+i,s=""+s;let u;if(l&&(u=o,o=void 0),!r.allowSelfLoops&&i===s)throw new oe(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);let d=r._nodes.get(i),c=r._nodes.get(s),h,f;if(!t&&(h=r._edges.get(a),h)){if((h.source.key!==i||h.target.key!==s)&&(!e||h.source.key!==s||h.target.key!==i))throw new oe(`Graph.${n}: inconsistency detected when attempting to merge the "${a}" edge with "${i}" source & "${s}" target vs. ("${h.source.key}", "${h.target.key}").`);f=h}if(!f&&!r.multi&&d&&(f=e?d.undirected[s]:d.out[s]),f){const x=[f.key,!1,!1,!1];if(l?!u:!o)return x;if(l){const m=f.attributes;f.attributes=u(m),r.emit("edgeAttributesUpdated",{type:"replace",key:f.key,attributes:f.attributes})}else We(f.attributes,o),r.emit("edgeAttributesUpdated",{type:"merge",key:f.key,attributes:f.attributes,data:o});return x}o=o||{},l&&u&&(o=u(o));const v={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new oe(`Graph.${n}: the "${a}" edge already exists in the graph.`);let _=!1,b=!1;d||(d=Ka(r,i,{}),_=!0,i===s&&(c=d,b=!0)),c||(c=Ka(r,s,{}),b=!0),h=new on(e,a,d,c,o),r._edges.set(a,h);const g=i===s;return e?(d.undirectedDegree++,c.undirectedDegree++,g&&(d.undirectedLoops++,r._undirectedSelfLoopCount++)):(d.outDegree++,c.inDegree++,g&&(d.directedLoops++,r._directedSelfLoopCount++)),r.multi?h.attachMulti():h.attach(),e?r._undirectedSize++:r._directedSize++,v.key=a,r.emit("edgeAdded",v),[a,!0,_,b]}function Vt(r,n){r._edges.delete(n.key);const{source:t,target:e,attributes:a}=n,i=n.undirected,s=t===e;i?(t.undirectedDegree--,e.undirectedDegree--,s&&(t.undirectedLoops--,r._undirectedSelfLoopCount--)):(t.outDegree--,e.inDegree--,s&&(t.directedLoops--,r._directedSelfLoopCount--)),r.multi?n.detachMulti():n.detach(),i?r._undirectedSize--:r._directedSize--,r.emit("edgeDropped",{key:n.key,attributes:a,source:t.key,target:e.key,undirected:i})}class Re extends ga.EventEmitter{constructor(n){if(super(),n=We({},mu,n),typeof n.multi!="boolean")throw new te(`Graph.constructor: invalid 'multi' option. Expecting a boolean but got "${n.multi}".`);if(!pu.has(n.type))throw new te(`Graph.constructor: invalid 'type' option. Should be one of "mixed", "directed" or "undirected" but got "${n.type}".`);if(typeof n.allowSelfLoops!="boolean")throw new te(`Graph.constructor: invalid 'allowSelfLoops' option. Expecting a boolean but got "${n.allowSelfLoops}".`);const t=n.type==="mixed"?So:n.type==="directed"?Eo:wo;tt(this,"NodeDataClass",t);const e="geid_"+gu()+"_";let a=0;const i=()=>{let s;do s=e+a++;while(this._edges.has(s));return s};tt(this,"_attributes",{}),tt(this,"_nodes",new Map),tt(this,"_edges",new Map),tt(this,"_directedSize",0),tt(this,"_undirectedSize",0),tt(this,"_directedSelfLoopCount",0),tt(this,"_undirectedSelfLoopCount",0),tt(this,"_edgeKeyGenerator",i),tt(this,"_options",n),Ya.forEach(s=>tt(this,s,this[s])),lt(this,"order",()=>this._nodes.size),lt(this,"size",()=>this._edges.size),lt(this,"directedSize",()=>this._directedSize),lt(this,"undirectedSize",()=>this._undirectedSize),lt(this,"selfLoopCount",()=>this._directedSelfLoopCount+this._undirectedSelfLoopCount),lt(this,"directedSelfLoopCount",()=>this._directedSelfLoopCount),lt(this,"undirectedSelfLoopCount",()=>this._undirectedSelfLoopCount),lt(this,"multi",this._options.multi),lt(this,"type",this._options.type),lt(this,"allowSelfLoops",this._options.allowSelfLoops),lt(this,"implementation",()=>"graphology")}_resetInstanceCounters(){this._directedSize=0,this._undirectedSize=0,this._directedSelfLoopCount=0,this._undirectedSelfLoopCount=0}hasNode(n){return this._nodes.has(""+n)}hasDirectedEdge(n,t){if(this.type==="undirected")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&!a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.out.hasOwnProperty(t):!1}throw new te(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasUndirectedEdge(n,t){if(this.type==="directed")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.undirected.hasOwnProperty(t):!1}throw new te(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasEdge(n,t){if(arguments.length===1){const e=""+n;return this._edges.has(e)}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?typeof e.out<"u"&&e.out.hasOwnProperty(t)||typeof e.undirected<"u"&&e.undirected.hasOwnProperty(t):!1}throw new te(`Graph.hasEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}directedEdge(n,t){if(this.type==="undirected")return;if(n=""+n,t=""+t,this.multi)throw new oe("Graph.directedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.directedEdges instead.");const e=this._nodes.get(n);if(!e)throw new K(`Graph.directedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new K(`Graph.directedEdge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||void 0;if(a)return a.key}undirectedEdge(n,t){if(this.type==="directed")return;if(n=""+n,t=""+t,this.multi)throw new oe("Graph.undirectedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.undirectedEdges instead.");const e=this._nodes.get(n);if(!e)throw new K(`Graph.undirectedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new K(`Graph.undirectedEdge: could not find the "${t}" target node in the graph.`);const a=e.undirected&&e.undirected[t]||void 0;if(a)return a.key}edge(n,t){if(this.multi)throw new oe("Graph.edge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.edges instead.");n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new K(`Graph.edge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new K(`Graph.edge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||e.undirected&&e.undirected[t]||void 0;if(a)return a.key}areDirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new K(`Graph.areDirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in||t in e.out}areOutNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new K(`Graph.areOutNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.out}areInNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new K(`Graph.areInNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in}areUndirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new K(`Graph.areUndirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="directed"?!1:t in e.undirected}areNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new K(`Graph.areNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&(t in e.in||t in e.out)||this.type!=="directed"&&t in e.undirected}areInboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new K(`Graph.areInboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.in||this.type!=="directed"&&t in e.undirected}areOutboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new K(`Graph.areOutboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.out||this.type!=="directed"&&t in e.undirected}inDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.inDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree}outDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.outDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree}directedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.directedDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree}undirectedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.undirectedDegree: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree}inboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.inboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree),e}outboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.outboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.outDegree),e}degree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.degree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree),e}inDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.inDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree-t.directedLoops}outDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.outDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree-t.directedLoops}directedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.directedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree-t.directedLoops*2}undirectedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.undirectedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree-t.undirectedLoops*2}inboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.inboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree,a+=t.directedLoops),e-a}outboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.outboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.outDegree,a+=t.directedLoops),e-a}degreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.degreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree,a+=t.directedLoops*2),e-a}source(n){n=""+n;const t=this._edges.get(n);if(!t)throw new K(`Graph.source: could not find the "${n}" edge in the graph.`);return t.source.key}target(n){n=""+n;const t=this._edges.get(n);if(!t)throw new K(`Graph.target: could not find the "${n}" edge in the graph.`);return t.target.key}extremities(n){n=""+n;const t=this._edges.get(n);if(!t)throw new K(`Graph.extremities: could not find the "${n}" edge in the graph.`);return[t.source.key,t.target.key]}opposite(n,t){n=""+n,t=""+t;const e=this._edges.get(t);if(!e)throw new K(`Graph.opposite: could not find the "${t}" edge in the graph.`);const a=e.source.key,i=e.target.key;if(n===a)return i;if(n===i)return a;throw new K(`Graph.opposite: the "${n}" node is not attached to the "${t}" edge (${a}, ${i}).`)}hasExtremity(n,t){n=""+n,t=""+t;const e=this._edges.get(n);if(!e)throw new K(`Graph.hasExtremity: could not find the "${n}" edge in the graph.`);return e.source.key===t||e.target.key===t}isUndirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new K(`Graph.isUndirected: could not find the "${n}" edge in the graph.`);return t.undirected}isDirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new K(`Graph.isDirected: could not find the "${n}" edge in the graph.`);return!t.undirected}isSelfLoop(n){n=""+n;const t=this._edges.get(n);if(!t)throw new K(`Graph.isSelfLoop: could not find the "${n}" edge in the graph.`);return t.source===t.target}addNode(n,t){return bu(this,n,t).key}mergeNode(n,t){if(t&&!je(t))throw new te(`Graph.mergeNode: invalid attributes. Expecting an object but got "${t}"`);n=""+n,t=t||{};let e=this._nodes.get(n);return e?(t&&(We(e.attributes,t),this.emit("nodeAttributesUpdated",{type:"merge",key:n,attributes:e.attributes,data:t})),[n,!1]):(e=new this.NodeDataClass(n,t),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:t}),[n,!0])}updateNode(n,t){if(t&&typeof t!="function")throw new te(`Graph.updateNode: invalid updater function. Expecting a function but got "${t}"`);n=""+n;let e=this._nodes.get(n);if(e){if(t){const i=e.attributes;e.attributes=t(i),this.emit("nodeAttributesUpdated",{type:"replace",key:n,attributes:e.attributes})}return[n,!1]}const a=t?t({}):{};return e=new this.NodeDataClass(n,a),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:a}),[n,!0]}dropNode(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new K(`Graph.dropNode: could not find the "${n}" node in the graph.`);let e;if(this.type!=="undirected"){for(const a in t.out){e=t.out[a];do Vt(this,e),e=e.next;while(e)}for(const a in t.in){e=t.in[a];do Vt(this,e),e=e.next;while(e)}}if(this.type!=="directed")for(const a in t.undirected){e=t.undirected[a];do Vt(this,e),e=e.next;while(e)}this._nodes.delete(n),this.emit("nodeDropped",{key:n,attributes:t.attributes})}dropEdge(n){let t;if(arguments.length>1){const e=""+arguments[0],a=""+arguments[1];if(t=rt(this,e,a,this.type),!t)throw new K(`Graph.dropEdge: could not find the "${e}" -> "${a}" edge in the graph.`)}else if(n=""+n,t=this._edges.get(n),!t)throw new K(`Graph.dropEdge: could not find the "${n}" edge in the graph.`);return Vt(this,t),this}dropDirectedEdge(n,t){if(arguments.length<2)throw new oe("Graph.dropDirectedEdge: it does not make sense to try and drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new oe("Graph.dropDirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");n=""+n,t=""+t;const e=rt(this,n,t,"directed");if(!e)throw new K(`Graph.dropDirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Vt(this,e),this}dropUndirectedEdge(n,t){if(arguments.length<2)throw new oe("Graph.dropUndirectedEdge: it does not make sense to drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new oe("Graph.dropUndirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");const e=rt(this,n,t,"undirected");if(!e)throw new K(`Graph.dropUndirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Vt(this,e),this}clear(){this._edges.clear(),this._nodes.clear(),this._resetInstanceCounters(),this.emit("cleared")}clearEdges(){const n=this._nodes.values();let t;for(;t=n.next(),t.done!==!0;)t.value.clear();this._edges.clear(),this._resetInstanceCounters(),this.emit("edgesCleared")}getAttribute(n){return this._attributes[n]}getAttributes(){return this._attributes}hasAttribute(n){return this._attributes.hasOwnProperty(n)}setAttribute(n,t){return this._attributes[n]=t,this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}updateAttribute(n,t){if(typeof t!="function")throw new te("Graph.updateAttribute: updater should be a function.");const e=this._attributes[n];return this._attributes[n]=t(e),this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}removeAttribute(n){return delete this._attributes[n],this.emit("attributesUpdated",{type:"remove",attributes:this._attributes,name:n}),this}replaceAttributes(n){if(!je(n))throw new te("Graph.replaceAttributes: provided attributes are not a plain object.");return this._attributes=n,this.emit("attributesUpdated",{type:"replace",attributes:this._attributes}),this}mergeAttributes(n){if(!je(n))throw new te("Graph.mergeAttributes: provided attributes are not a plain object.");return We(this._attributes,n),this.emit("attributesUpdated",{type:"merge",attributes:this._attributes,data:n}),this}updateAttributes(n){if(typeof n!="function")throw new te("Graph.updateAttributes: provided updater is not a function.");return this._attributes=n(this._attributes),this.emit("attributesUpdated",{type:"update",attributes:this._attributes}),this}updateEachNodeAttributes(n,t){if(typeof n!="function")throw new te("Graph.updateEachNodeAttributes: expecting an updater function.");if(t&&!Xa(t))throw new te("Graph.updateEachNodeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._nodes.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,i.attributes=n(i.key,i.attributes);this.emit("eachNodeAttributesUpdated",{hints:t||null})}updateEachEdgeAttributes(n,t){if(typeof n!="function")throw new te("Graph.updateEachEdgeAttributes: expecting an updater function.");if(t&&!Xa(t))throw new te("Graph.updateEachEdgeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._edges.values();let a,i,s,o;for(;a=e.next(),a.done!==!0;)i=a.value,s=i.source,o=i.target,i.attributes=n(i.key,i.attributes,s.key,o.key,s.attributes,o.attributes,i.undirected);this.emit("eachEdgeAttributesUpdated",{hints:t||null})}forEachAdjacencyEntry(n){if(typeof n!="function")throw new te("Graph.forEachAdjacencyEntry: expecting a callback.");Gn(!1,!1,!1,this,n)}forEachAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new te("Graph.forEachAdjacencyEntryWithOrphans: expecting a callback.");Gn(!1,!1,!0,this,n)}forEachAssymetricAdjacencyEntry(n){if(typeof n!="function")throw new te("Graph.forEachAssymetricAdjacencyEntry: expecting a callback.");Gn(!1,!0,!1,this,n)}forEachAssymetricAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new te("Graph.forEachAssymetricAdjacencyEntryWithOrphans: expecting a callback.");Gn(!1,!0,!0,this,n)}nodes(){return Array.from(this._nodes.keys())}forEachNode(n){if(typeof n!="function")throw new te("Graph.forEachNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)}findNode(n){if(typeof n!="function")throw new te("Graph.findNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return a.key}mapNodes(n){if(typeof n!="function")throw new te("Graph.mapNode: expecting a callback.");const t=this._nodes.values();let e,a;const i=new Array(this.order);let s=0;for(;e=t.next(),e.done!==!0;)a=e.value,i[s++]=n(a.key,a.attributes);return i}someNode(n){if(typeof n!="function")throw new te("Graph.someNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return!0;return!1}everyNode(n){if(typeof n!="function")throw new te("Graph.everyNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,!n(a.key,a.attributes))return!1;return!0}filterNodes(n){if(typeof n!="function")throw new te("Graph.filterNodes: expecting a callback.");const t=this._nodes.values();let e,a;const i=[];for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)&&i.push(a.key);return i}reduceNodes(n,t){if(typeof n!="function")throw new te("Graph.reduceNodes: expecting a callback.");if(arguments.length<2)throw new te("Graph.reduceNodes: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.");let e=t;const a=this._nodes.values();let i,s;for(;i=a.next(),i.done!==!0;)s=i.value,e=n(e,s.key,s.attributes);return e}nodeEntries(){const n=this._nodes.values();return{[Symbol.iterator](){return this},next(){const t=n.next();if(t.done)return t;const e=t.value;return{value:{node:e.key,attributes:e.attributes},done:!1}}}}export(){const n=new Array(this._nodes.size);let t=0;this._nodes.forEach((a,i)=>{n[t++]=du(i,a)});const e=new Array(this._edges.size);return t=0,this._edges.forEach((a,i)=>{e[t++]=cu(this.type,i,a)}),{options:{type:this.type,multi:this.multi,allowSelfLoops:this.allowSelfLoops},attributes:this.getAttributes(),nodes:n,edges:e}}import(n,t=!1){if(n instanceof Re)return n.forEachNode((l,u)=>{t?this.mergeNode(l,u):this.addNode(l,u)}),n.forEachEdge((l,u,d,c,h,f,v)=>{t?v?this.mergeUndirectedEdgeWithKey(l,d,c,u):this.mergeDirectedEdgeWithKey(l,d,c,u):v?this.addUndirectedEdgeWithKey(l,d,c,u):this.addDirectedEdgeWithKey(l,d,c,u)}),this;if(!je(n))throw new te("Graph.import: invalid argument. Expecting a serialized graph or, alternatively, a Graph instance.");if(n.attributes){if(!je(n.attributes))throw new te("Graph.import: invalid attributes. Expecting a plain object.");t?this.mergeAttributes(n.attributes):this.replaceAttributes(n.attributes)}let e,a,i,s,o;if(n.nodes){if(i=n.nodes,!Array.isArray(i))throw new te("Graph.import: invalid nodes. Expecting an array.");for(e=0,a=i.length;e<a;e++){s=i[e],hu(s);const{key:l,attributes:u}=s;t?this.mergeNode(l,u):this.addNode(l,u)}}if(n.edges){let l=!1;if(this.type==="undirected"&&(l=!0),i=n.edges,!Array.isArray(i))throw new te("Graph.import: invalid edges. Expecting an array.");for(e=0,a=i.length;e<a;e++){o=i[e],fu(o);const{source:u,target:d,attributes:c,undirected:h=l}=o;let f;"key"in o?(f=t?h?this.mergeUndirectedEdgeWithKey:this.mergeDirectedEdgeWithKey:h?this.addUndirectedEdgeWithKey:this.addDirectedEdgeWithKey,f.call(this,o.key,u,d,c)):(f=t?h?this.mergeUndirectedEdge:this.mergeDirectedEdge:h?this.addUndirectedEdge:this.addDirectedEdge,f.call(this,u,d,c))}}return this}nullCopy(n){const t=new Re(We({},this._options,n));return t.replaceAttributes(We({},this.getAttributes())),t}emptyCopy(n){const t=this.nullCopy(n);return this._nodes.forEach((e,a)=>{const i=We({},e.attributes);e=new t.NodeDataClass(a,i),t._nodes.set(a,e)}),t}copy(n){if(n=n||{},typeof n.type=="string"&&n.type!==this.type&&n.type!=="mixed")throw new oe(`Graph.copy: cannot create an incompatible copy from "${this.type}" type to "${n.type}" because this would mean losing information about the current graph.`);if(typeof n.multi=="boolean"&&n.multi!==this.multi&&n.multi!==!0)throw new oe("Graph.copy: cannot create an incompatible copy by downgrading a multi graph to a simple one because this would mean losing information about the current graph.");if(typeof n.allowSelfLoops=="boolean"&&n.allowSelfLoops!==this.allowSelfLoops&&n.allowSelfLoops!==!0)throw new oe("Graph.copy: cannot create an incompatible copy from a graph allowing self loops to one that does not because this would mean losing information about the current graph.");const t=this.emptyCopy(n),e=this._edges.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,ko(t,"copy",!1,i.undirected,i.key,i.source.key,i.target.key,We({},i.attributes));return t}toJSON(){return this.export()}toString(){return"[object Graph]"}inspect(){const n={};this._nodes.forEach((i,s)=>{n[s]=i.attributes});const t={},e={};this._edges.forEach((i,s)=>{const o=i.undirected?"--":"->";let l="",u=i.source.key,d=i.target.key,c;i.undirected&&u>d&&(c=u,u=d,d=c);const h=`(${u})${o}(${d})`;s.startsWith("geid_")?this.multi&&(typeof e[h]>"u"?e[h]=0:e[h]++,l+=`${e[h]}. `):l+=`[${s}]: `,l+=h,t[l]=i.attributes});const a={};for(const i in this)this.hasOwnProperty(i)&&!Ya.has(i)&&typeof this[i]!="function"&&typeof i!="symbol"&&(a[i]=this[i]);return a.attributes=this._attributes,a.nodes=n,a.edges=t,tt(a,"constructor",this.constructor),a}}typeof Symbol<"u"&&(Re.prototype[Symbol.for("nodejs.util.inspect.custom")]=Re.prototype.inspect);vu.forEach(r=>{["add","merge","update"].forEach(n=>{const t=r.name(n),e=n==="add"?ko:yu;r.generateKey?Re.prototype[t]=function(a,i,s){return e(this,t,!0,(r.type||this.type)==="undirected",null,a,i,s,n==="update")}:Re.prototype[t]=function(a,i,s,o){return e(this,t,!1,(r.type||this.type)==="undirected",a,i,s,o,n==="update")}})});Dl(Re);Wl(Re);tu(Re);uu(Re);class Lo extends Re{constructor(n){const t=We({type:"directed"},n);if("multi"in t&&t.multi!==!1)throw new te("DirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="directed")throw new te('DirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class Po extends Re{constructor(n){const t=We({type:"undirected"},n);if("multi"in t&&t.multi!==!1)throw new te("UndirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="undirected")throw new te('UndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class Io extends Re{constructor(n){const t=We({multi:!0},n);if("multi"in t&&t.multi!==!0)throw new te("MultiGraph.from: inconsistent indication that the graph should be simple in given options!");super(t)}}class Fo extends Re{constructor(n){const t=We({type:"directed",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new te("MultiDirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="directed")throw new te('MultiDirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class No extends Re{constructor(n){const t=We({type:"undirected",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new te("MultiUndirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="undirected")throw new te('MultiUndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}function sn(r){r.from=function(n,t){const e=We({},n.options,t),a=new r(e);return a.import(n),a}}sn(Re);sn(Lo);sn(Po);sn(Io);sn(Fo);sn(No);Re.Graph=Re;Re.DirectedGraph=Lo;Re.UndirectedGraph=Po;Re.MultiGraph=Io;Re.MultiDirectedGraph=Fo;Re.MultiUndirectedGraph=No;Re.InvalidArgumentsGraphError=te;Re.NotFoundGraphError=K;Re.UsageGraphError=oe;function Xr(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function ya(r,n){if(r){if(typeof r=="string")return Xr(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?Xr(r,n):void 0}}function xu(r){if(Array.isArray(r))return r}function _u(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n===0){if(Object(t)!==t)return;l=!1}else for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function Tu(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function ke(r,n){return xu(r)||_u(r,n)||ya(r,n)||Tu()}function $(r,n){var t=typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(!t){if(Array.isArray(r)||(t=ya(r))||n){t&&(r=t);var e=0,a=function(){};return{s:a,n:function(){return e>=r.length?{done:!0}:{done:!1,value:r[e++]}},e:function(l){throw l},f:a}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var i,s=!0,o=!1;return{s:function(){t=t.call(r)},n:function(){var l=t.next();return s=l.done,l},e:function(l){o=!0,i=l},f:function(){try{s||t.return==null||t.return()}finally{if(o)throw i}}}}function ut(){return Float32Array.of(1,0,0,0,1,0,0,0,1)}function zn(r,n,t){return r[0]=n,r[4]=typeof t=="number"?t:n,r}function Za(r,n){var t=Math.sin(n),e=Math.cos(n);return r[0]=e,r[1]=t,r[3]=-t,r[4]=e,r}function Qa(r,n,t){return r[6]=n,r[7]=t,r}function Rt(r,n){var t=r[0],e=r[1],a=r[2],i=r[3],s=r[4],o=r[5],l=r[6],u=r[7],d=r[8],c=n[0],h=n[1],f=n[2],v=n[3],_=n[4],b=n[5],g=n[6],x=n[7],m=n[8];return r[0]=c*t+h*i+f*l,r[1]=c*e+h*s+f*u,r[2]=c*a+h*o+f*d,r[3]=v*t+_*i+b*l,r[4]=v*e+_*s+b*u,r[5]=v*a+_*o+b*d,r[6]=g*t+x*i+m*l,r[7]=g*e+x*s+m*u,r[8]=g*a+x*o+m*d,r}function Go(r,n){var t=Math.cos(n),e=Math.sin(n);return{x:t*r.x+e*r.y,y:-e*r.x+t*r.y}}function Cn(r,n){var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:1,e=r[0],a=r[1],i=r[3],s=r[4],o=r[6],l=r[7],u=n.x,d=n.y;return{x:u*e+d*i+o*t,y:u*a+d*s+l*t}}function Su(r,n){var t=r.height/r.width,e=n.height/n.width;return t<1&&e>1||t>1&&e<1?1:Math.min(Math.max(e,1/e),Math.max(1/t,t))}function Wt(r,n,t,e,a){var i=r.angle,s=r.ratio,o=r.x,l=r.y,u=n.width,d=n.height,c=ut(),h=Math.min(u,d)-2*e,f=Su(n,t);return a?(Rt(c,Qa(ut(),o,l)),Rt(c,zn(ut(),s)),Rt(c,Za(ut(),i)),Rt(c,zn(ut(),u/h/2/f,d/h/2/f))):(Rt(c,zn(ut(),2*(h/u)*f,2*(h/d)*f)),Rt(c,Za(ut(),-i)),Rt(c,zn(ut(),1/s)),Rt(c,Qa(ut(),-o,-l))),c}function Eu(r,n,t){var e=Cn(r,{x:Math.cos(n.angle),y:Math.sin(n.angle)},0),a=e.x,i=e.y;return 1/Math.sqrt(Math.pow(a,2)+Math.pow(i,2))/t.width}function zo(r,n,t,e,a){var i=Math.floor(n/a*e),s=Math.floor(r.drawingBufferHeight/a-t/a*e);return[i,s]}var Sn={black:"#000000",silver:"#C0C0C0",gray:"#808080",grey:"#808080",white:"#FFFFFF",maroon:"#800000",red:"#FF0000",purple:"#800080",fuchsia:"#FF00FF",green:"#008000",lime:"#00FF00",olive:"#808000",yellow:"#FFFF00",navy:"#000080",blue:"#0000FF",teal:"#008080",aqua:"#00FFFF",darkblue:"#00008B",mediumblue:"#0000CD",darkgreen:"#006400",darkcyan:"#008B8B",deepskyblue:"#00BFFF",darkturquoise:"#00CED1",mediumspringgreen:"#00FA9A",springgreen:"#00FF7F",cyan:"#00FFFF",midnightblue:"#191970",dodgerblue:"#1E90FF",lightseagreen:"#20B2AA",forestgreen:"#228B22",seagreen:"#2E8B57",darkslategray:"#2F4F4F",darkslategrey:"#2F4F4F",limegreen:"#32CD32",mediumseagreen:"#3CB371",turquoise:"#40E0D0",royalblue:"#4169E1",steelblue:"#4682B4",darkslateblue:"#483D8B",mediumturquoise:"#48D1CC",indigo:"#4B0082",darkolivegreen:"#556B2F",cadetblue:"#5F9EA0",cornflowerblue:"#6495ED",rebeccapurple:"#663399",mediumaquamarine:"#66CDAA",dimgray:"#696969",dimgrey:"#696969",slateblue:"#6A5ACD",olivedrab:"#6B8E23",slategray:"#708090",slategrey:"#708090",lightslategray:"#778899",lightslategrey:"#778899",mediumslateblue:"#7B68EE",lawngreen:"#7CFC00",chartreuse:"#7FFF00",aquamarine:"#7FFFD4",skyblue:"#87CEEB",lightskyblue:"#87CEFA",blueviolet:"#8A2BE2",darkred:"#8B0000",darkmagenta:"#8B008B",saddlebrown:"#8B4513",darkseagreen:"#8FBC8F",lightgreen:"#90EE90",mediumpurple:"#9370DB",darkviolet:"#9400D3",palegreen:"#98FB98",darkorchid:"#9932CC",yellowgreen:"#9ACD32",sienna:"#A0522D",brown:"#A52A2A",darkgray:"#A9A9A9",darkgrey:"#A9A9A9",lightblue:"#ADD8E6",greenyellow:"#ADFF2F",paleturquoise:"#AFEEEE",lightsteelblue:"#B0C4DE",powderblue:"#B0E0E6",firebrick:"#B22222",darkgoldenrod:"#B8860B",mediumorchid:"#BA55D3",rosybrown:"#BC8F8F",darkkhaki:"#BDB76B",mediumvioletred:"#C71585",indianred:"#CD5C5C",peru:"#CD853F",chocolate:"#D2691E",tan:"#D2B48C",lightgray:"#D3D3D3",lightgrey:"#D3D3D3",thistle:"#D8BFD8",orchid:"#DA70D6",goldenrod:"#DAA520",palevioletred:"#DB7093",crimson:"#DC143C",gainsboro:"#DCDCDC",plum:"#DDA0DD",burlywood:"#DEB887",lightcyan:"#E0FFFF",lavender:"#E6E6FA",darksalmon:"#E9967A",violet:"#EE82EE",palegoldenrod:"#EEE8AA",lightcoral:"#F08080",khaki:"#F0E68C",aliceblue:"#F0F8FF",honeydew:"#F0FFF0",azure:"#F0FFFF",sandybrown:"#F4A460",wheat:"#F5DEB3",beige:"#F5F5DC",whitesmoke:"#F5F5F5",mintcream:"#F5FFFA",ghostwhite:"#F8F8FF",salmon:"#FA8072",antiquewhite:"#FAEBD7",linen:"#FAF0E6",lightgoldenrodyellow:"#FAFAD2",oldlace:"#FDF5E6",magenta:"#FF00FF",deeppink:"#FF1493",orangered:"#FF4500",tomato:"#FF6347",hotpink:"#FF69B4",coral:"#FF7F50",darkorange:"#FF8C00",lightsalmon:"#FFA07A",orange:"#FFA500",lightpink:"#FFB6C1",pink:"#FFC0CB",gold:"#FFD700",peachpuff:"#FFDAB9",navajowhite:"#FFDEAD",moccasin:"#FFE4B5",bisque:"#FFE4C4",mistyrose:"#FFE4E1",blanchedalmond:"#FFEBCD",papayawhip:"#FFEFD5",lavenderblush:"#FFF0F5",seashell:"#FFF5EE",cornsilk:"#FFF8DC",lemonchiffon:"#FFFACD",floralwhite:"#FFFAF0",snow:"#FFFAFA",lightyellow:"#FFFFE0",ivory:"#FFFFF0"},Mo=new Int8Array(4),Yn=new Int32Array(Mo.buffer,0,1),Wo=new Float32Array(Mo.buffer,0,1),wu=/^\s*rgba?\s*\(/,Au=/^\s*rgba?\s*\(\s*([0-9]*)\s*,\s*([0-9]*)\s*,\s*([0-9]*)(?:\s*,\s*(.*)?)?\)\s*$/;function lr(r){var n=0,t=0,e=0,a=1,i=r.toLowerCase();if(i==="transparent")return{r:0,g:0,b:0,a:0};if(i in Sn)return lr(Sn[i]);if(r[0]==="#")r.length===4?(n=parseInt(r.charAt(1)+r.charAt(1),16),t=parseInt(r.charAt(2)+r.charAt(2),16),e=parseInt(r.charAt(3)+r.charAt(3),16)):(n=parseInt(r.charAt(1)+r.charAt(2),16),t=parseInt(r.charAt(3)+r.charAt(4),16),e=parseInt(r.charAt(5)+r.charAt(6),16)),r.length===9&&(a=parseInt(r.charAt(7)+r.charAt(8),16)/255);else if(wu.test(r)){var s=r.match(Au);s&&(n=+s[1],t=+s[2],e=+s[3],s[4]&&(a=+s[4]))}return{r:n,g:t,b:e,a}}function Ru(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=lr(r),e=t.r,a=t.g,i=t.b,s=t.a;return n?[e/255*s,a/255*s,i/255*s,s]:[e/255,a/255,i/255,s]}var Jt={};for(var Mn in Sn)Jt[Mn]=vt(Sn[Mn]),Jt[Sn[Mn]]=Jt[Mn];function Du(r,n,t,e,a){return Yn[0]=e<<24|t<<16|n<<8|r,Yn[0]=Yn[0]&4278190079,Wo[0]}function vt(r){if(r=r.toLowerCase(),typeof Jt[r]<"u")return Jt[r];var n=lr(r),t=n.r,e=n.g,a=n.b,i=n.a;i=i*255|0;var s=Du(t,e,a,i);return Jt[r]=s,s}function Ut(r,n){Wo[0]=vt(r);var t=Yn[0],e=t&255,a=t>>8&255,i=t>>16&255,s=t>>24&255;return[e,a,i,s]}function rr(r){var n=r>>>8&255,t=r>>>16&255,e=r>>>24&255,a=r&255;return(a<<24|e<<16|t<<8|n)>>>0}function Bo(r,n,t,e){return(t<<24|n<<16|r<<8|e)>>>0}function Cu(r,n,t,e,a,i){var s=zo(r,t,e,a,i),o=ke(s,2),l=o[0],u=o[1],d=new Uint8Array(4);r.bindFramebuffer(r.FRAMEBUFFER,n),r.readPixels(l,u,1,1,r.RGBA,r.UNSIGNED_BYTE,d);var c=ke(d,4),h=c[0],f=c[1],v=c[2],_=c[3];return[h,f,v,_]}function ku(r){var n=lr(r),t=n.r,e=n.g,a=n.b,i=n.a,s=(t/255).toFixed(6),o=(e/255).toFixed(6),l=(a/255).toFixed(6),u=i.toFixed(6);return"vec4(".concat(s,", ").concat(o,", ").concat(l,", ").concat(u,")")}function Lu(r,n){if(typeof r!="object"||!r)return r;var t;if(typeof Symbol<"u"&&(t=r[Symbol.toPrimitive])!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return String(r)}function Oo(r){var n=Lu(r,"string");return typeof n=="symbol"?n:n+""}function F(r,n,t){return(n=Oo(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function Ja(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function Z(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?Ja(Object(t),!0).forEach(function(e){F(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):Ja(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function be(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function ei(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,Oo(e.key),e)}}function ye(r,n,t){return n&&ei(r.prototype,n),t&&ei(r,t),Object.defineProperty(r,"prototype",{writable:!1}),r}function en(r){return en=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},en(r)}function Uo(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(Uo=function(){return!!r})()}function Pu(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function Iu(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return Pu(r)}function Oe(r,n,t){return n=en(n),Iu(r,Uo()?Reflect.construct(n,t||[],en(r).constructor):n.apply(r,t))}function Yr(r,n){return Yr=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},Yr(r,n)}function Ue(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&Yr(r,n)}function Fu(r){if(Array.isArray(r))return Xr(r)}function Nu(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function Gu(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function le(r){return Fu(r)||Nu(r)||ya(r)||Gu()}function Se(r){"@babel/helpers - typeof";return Se=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},Se(r)}function Ct(r){return Se(r)==="object"&&r!==null&&"attribute"in r}function zu(){var r=`
float sdf_circle(vec2 uv, float size) {
  return length(uv) - size;
}
`;return{name:"circle",glsl:r,uniforms:[]}}function jo(r){var n,t=WebGL2RenderingContext,e=t.UNSIGNED_BYTE,a=(n=void 0)!==null&&n!==void 0?n:{attribute:"color"};if(!Ct(a)){var i=a,s=`
vec4 layer_fill() {
  return `.concat(ku(i),`;
}
`);return{name:"fill",uniforms:[],attributes:[],glsl:s}}var o=a.attribute,l=`
vec4 layer_fill(vec4 v_fillColor) {
  return v_fillColor;
}
`;return{name:"fill",uniforms:[],attributes:[{name:"fillColor",size:4,type:e,normalized:!0,source:o}],glsl:l}}function ln(r){{var n=`
// Plain solid color layer
vec4 layer_plain(EdgeContext ctx) {
  return v_color;
}
`;return{name:"plain",glsl:n,uniforms:[],attributes:[]}}}function Ho(){var r=`
// Position at parameter t ∈ [0, 1]
vec2 path_straight_position(float t, vec2 source, vec2 target) {
  return mix(source, target, t);
}

// Total length of the path (analytical - more efficient than sampling)
float path_straight_length(vec2 source, vec2 target) {
  return length(target - source);
}
`;return{name:"straight",segments:1,minBodyLengthRatio:0,linearParameterization:!0,glsl:r,uniforms:[],attributes:[]}}function $o(r){var n={},t=n.segments,e=t===void 0?32:t,a=`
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
`;return{name:"loop",segments:e,glsl:a,needsNodeSize:!0,uniforms:[],attributes:[{name:"loopRadius",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopAngle",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopSpread",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopFixedOrientation",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{loopRadius:{type:"number",default:4},loopAngle:{type:"number",default:Math.PI/4},loopSpread:{type:"number",default:80*Math.PI/180},loopFixedOrientation:{type:"number",default:0}},spread:{variable:"loopRadius",compute:function(s){return s+4}}}}function Mu(r){return Se(r)==="object"&&"glsl"in r&&!("attributes"in r)}function Wu(r){return Se(r)==="object"&&"glsl"in r&&!("attributes"in r)}var Kr={shapes:[zu()],variables:{},layers:[jo()],label:{},backdrop:{},labelAttachments:{}},Kn={paths:[Ho(),$o()],extremities:[],variables:{},layers:[ln()],defaultHead:"none",defaultTail:"none",label:{}},Zr=["nodes","topNodes"],Qr=["edges","topEdges"],Jr=[].concat(Qr,Zr),Bu={nodes:Kr,edges:Kn,depthLayers:le(Jr)},Ou=function(n){return n},Uu=function(n){return n*n},ju=function(n){return n*(2-n)},Hu=function(n){return(n*=2)<1?.5*n*n:-.5*(--n*(n-2)-1)},$u=function(n){return n*n*n},Vu=function(n){return--n*n*n+1},qu=function(n){return(n*=2)<1?.5*n*n*n:.5*((n-=2)*n*n+2)},Xu=function(n){return n===0?0:Math.pow(2,10*(n-1))},Yu=function(n){return n===1?1:1-Math.pow(2,-10*n)},Ku=function(n){return n===0?0:n===1?1:n<.5?Math.pow(2,10*(2*n-1))/2:(2-Math.pow(2,-10*(2*n-1)))/2},ti={linear:Ou,quadraticIn:Uu,quadraticOut:ju,quadraticInOut:Hu,cubicIn:$u,cubicOut:Vu,cubicInOut:qu,exponentialIn:Xu,exponentialOut:Yu,exponentialInOut:Ku};function Vo(r){return r?typeof r=="function"?r:ti[r]:ti.linear}function xa(r){return Se(r)==="object"&&r!==null&&"attribute"in r}function qo(r){return typeof r=="function"}function Xo(r){return Se(r)==="object"&&r!==null&&"when"in r&&typeof r.when=="function"&&"then"in r}function Yo(r){return Se(r)==="object"&&r!==null&&"whenState"in r&&"then"in r}function Ko(r){return Se(r)==="object"&&r!==null&&"whenData"in r&&"then"in r}var Zu={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,isDragged:!1},Qu={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,parallelIndex:0,parallelCount:1},Ju={isIdle:!0,isPanning:!1,isZooming:!1,isDragging:!1,hasHovered:!1,hasHighlighted:!1};function ed(r){return Z(Z({},Zu),r)}function td(r){return Z(Z({},Qu),r)}function ni(r){return Z(Z({},Ju),r)}var Zo={x:{attribute:"x"},y:{attribute:"y"},size:{whenState:"isHovered",then:{attribute:"size",defaultValue:12},else:{attribute:"size",defaultValue:10}},color:{attribute:"color",defaultValue:"#666"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"},labelVisibility:{whenState:"isHovered",then:"visible",else:"auto"},backdropVisibility:{whenState:"isHovered",then:"visible",else:"hidden"},backdropColor:"#ffffff",backdropShadowColor:"rgba(0, 0, 0, 0.5)",backdropShadowBlur:12,backdropPadding:6},Qo={size:{attribute:"size",defaultValue:1},color:{attribute:"color",defaultValue:"#ccc"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"}},ri={nodes:Zo,edges:Qo},Tr={nodes:Z(Z({},Zo),{},{depth:{whenState:"isHovered",then:"topNodes",else:"nodes"}}),edges:Z(Z({},Qo),{},{depth:{whenState:["isHighlighted","isHovered"],then:"topEdges",else:"edges"}})};function nd(r){return"min"in r||"max"in r||"minValue"in r||"maxValue"in r||"easing"in r}function rd(r){return"dict"in r}function ur(r,n){return typeof r=="string"?n[r]===!0:Array.isArray(r)?r.every(function(t){return n[t]===!0}):Se(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=ke(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function ad(r,n){var t=n[r.attribute];return t===void 0?r.defaultValue:t}function id(r,n,t){var e,a,i,s,o=n[r.attribute];if(o===void 0)return r.defaultValue;var l=Number(o);if(isNaN(l))return r.defaultValue;if(r.min===void 0&&r.max===void 0)return l;var u=(e=r.minValue)!==null&&e!==void 0?e:l,d=(a=r.maxValue)!==null&&a!==void 0?a:l;if(d===u){var c;return(c=r.min)!==null&&c!==void 0?c:l}var h=(l-u)/(d-u);h=Math.max(0,Math.min(1,h));var f=Vo(r.easing);h=f(h);var v=(i=r.min)!==null&&i!==void 0?i:0,_=(s=r.max)!==null&&s!==void 0?s:1;return v+h*(_-v)}function od(r,n){var t=n[r.attribute];if(t===void 0)return r.defaultValue;var e=String(t);return e in r.dict?r.dict[e]:r.defaultValue}function sd(r,n,t){return rd(r)?od(r,n):nd(r)?id(r,n):ad(r,n)}function Jo(r,n){return typeof r=="string"?!!n[r]:Array.isArray(r)?r.every(function(t){return!!n[t]}):Se(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=ke(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function Zn(r,n,t,e,a,i){if(r==null)return i;if(Se(r)!=="object"&&typeof r!="function")return r;if(Xo(r)){var s=r.when(n,t,e,a)?r.then:r.else;return s===void 0?i:Zn(s,n,t,e,a,i)}if(Yo(r)){var o=ur(r.whenState,t)?r.then:r.else;return o===void 0?i:Zn(o,n,t,e,a,i)}if(Ko(r)){var l=Jo(r.whenData,n)?r.then:r.else;return l===void 0?i:Zn(l,n,t,e,a,i)}if(qo(r)){var u=r(n,t,e,a);return u??i}if(xa(r)){var d=sd(r,n);return d??i}return r}function dt(r){if(r==null)return"static";if(Xo(r))return"graph-state";if(Yo(r)){var n=dt(r.then),t=r.else!==void 0?dt(r.else):"static";return nt("item-state",nt(n,t))}if(Ko(r)){var e=dt(r.then),a=r.else!==void 0?dt(r.else):"static";return nt(e,a)}return qo(r)?"graph-state":(xa(r),"static")}function nt(r,n){return r==="graph-state"||n==="graph-state"?"graph-state":r==="item-state"||n==="item-state"?"item-state":"static"}function ai(r){if(!r)return{dependency:"static",xAttribute:null,yAttribute:null};var n=Array.isArray(r)?r:[r],t="static",e=null,a=null,i=$(n),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if("matchData"in o&&"cases"in o)for(var l=o.cases,u=0,d=Object.values(l);u<d.length;u++)for(var c=d[u],h=0,f=Object.values(c);h<f.length;h++){var v=f[h];t=nt(t,dt(v))}else if("matchState"in o&&"cases"in o){t=nt(t,"item-state");for(var _=o.cases,b=0,g=Object.values(_);b<g.length;b++)for(var x=g[b],m=0,p=Object.values(x);m<p.length;m++){var y=p[m];t=nt(t,dt(y))}}else if("when"in o&&"then"in o)t="graph-state";else if("whenState"in o){t=nt(t,"item-state");var T=o.then;if(T&&Se(T)==="object")for(var E=0,A=Object.values(T);E<A.length;E++){var D=A[E];t=nt(t,dt(D))}var R=o.else;if(R&&Se(R)==="object")for(var G=0,k=Object.values(R);G<k.length;G++){var S=k[G];t=nt(t,dt(S))}}else if("whenData"in o){var N=o.then;if(N&&Se(N)==="object")for(var z=0,I=Object.values(N);z<I.length;z++){var w=I[z];t=nt(t,dt(w))}var P=o.else;if(P&&Se(P)==="object")for(var L=0,M=Object.values(P);L<M.length;L++){var H=M[L];t=nt(t,dt(H))}}else for(var j=0,O=Object.entries(o);j<O.length;j++){var V=ke(O[j],2),ee=V[0],ce=V[1];if(!Ta.has(ee)&&(t=nt(t,dt(ce)),(ee==="x"||ee==="y")&&xa(ce))){var fe=ce.attribute;ee==="x"&&!e&&(e=fe),ee==="y"&&!a&&(a=fe)}}}}catch(pe){i.e(pe)}finally{i.f()}return{dependency:t,xAttribute:e,yAttribute:a}}var Dt={size:10,color:"#666",opacity:1,shape:"circle",rotationAlignment:"viewport",labelRotationAlignment:"viewport",visibility:"visible",depth:"nodes",zIndex:0,label:"",labelColor:"#000",labelSize:12,labelFont:"sans-serif",labelVisibility:"auto",labelPosition:"right",labelAngle:0,labelDepth:"nodes",backdropVisibility:"hidden",backdropColor:"transparent",backdropShadowColor:"transparent",backdropShadowBlur:0,backdropPadding:0,backdropBorderColor:"transparent",backdropBorderWidth:0,backdropCornerRadius:0,backdropLabelPadding:-1,backdropArea:"both",labelAttachment:null,labelAttachmentPlacement:"below"},_a={size:1,color:"#ccc",opacity:1,path:"straight",selfLoopPath:"loop",parallelSpread:.25,tail:"none",head:"none",visibility:"visible",depth:"edges",zIndex:0,label:"",labelColor:"#666",labelVisibility:"auto",labelDepth:"edges"},Ta=new Set(["when","whenState","whenData","then","else"]),ii=Object.keys(Dt),ld=Object.values(Dt),oi=Object.keys(_a),ud=Object.values(_a);function qt(r,n,t,e,a,i,s){for(var o in n){var l;if(!Ta.has(o)){var u=(l=r[o])!==null&&l!==void 0?l:s[o];r[o]=Zn(n[o],t,e,a,i,u)}}"depth"in n&&!("labelDepth"in n)&&(r.labelDepth=r.depth)}function es(r,n,t,e,a,i,s){var o=$(n),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if("matchData"in u&&"cases"in u){var d,c=String((d=t[u.matchData])!==null&&d!==void 0?d:""),h=u.cases;c in h&&qt(r,h[c],t,e,a,i,s)}else if("matchState"in u&&"cases"in u){var f,v=String((f=e[u.matchState])!==null&&f!==void 0?f:""),_=u.cases;v in _&&qt(r,_[v],t,e,a,i,s)}else if("when"in u&&"then"in u){var b=u.when;if(!b(t,e,a,i))continue;qt(r,u.then,t,e,a,i,s)}else if("whenState"in u&&"then"in u){if(!ur(u.whenState,e))continue;qt(r,u.then,t,e,a,i,s)}else if("whenData"in u&&"then"in u){if(!Jo(u.whenData,t))continue;qt(r,u.then,t,e,a,i,s)}else qt(r,u,t,e,a,i,s)}}catch(g){o.e(g)}finally{o.f()}}function si(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=ii.length;l<u;l++)o[ii[l]]=ld[l];if(o.x=void 0,o.y=void 0,o.labelBackgroundColor=void 0,o.labelBackgroundPadding=void 0,o.labelCursor=void 0,!r){var d,c,h,f,v;return o.x=(d=n.x)!==null&&d!==void 0?d:0,o.y=(c=n.y)!==null&&c!==void 0?c:0,s.size=(h=n.size)!==null&&h!==void 0?h:10,s.color=(f=n.color)!==null&&f!==void 0?f:"#666",s.label=(v=n.label)!==null&&v!==void 0?v:"",s}var _=Array.isArray(r)?r:[r];return es(o,_,n,t,e,a,Dt),s}function li(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=oi.length;l<u;l++)o[oi[l]]=ud[l];if(!r){var d,c,h;return s.size=(d=n.size)!==null&&d!==void 0?d:1,s.color=(c=n.color)!==null&&c!==void 0?c:"#ccc",s.label=(h=n.label)!==null&&h!==void 0?h:"",s}var f=Array.isArray(r)?r:[r];return es(o,f,n,t,e,a,_a),typeof o.labelPosition=="number"&&(o.labelPosition=void 0),s}function dd(r,n,t){var e,a;if(r==null)return t;if(typeof r=="function")return(e=r(n))!==null&&e!==void 0?e:t;if(Se(r)==="object"&&"when"in r){var i,s=r,o=s.when(n),l=o?s.then:s.else;return l===void 0?t:typeof l=="function"?(i=l(n))!==null&&i!==void 0?i:t:l??t}if(Se(r)==="object"&&"whenState"in r){var u,d=r,c=ur(d.whenState,n),h=c?d.then:d.else;return h===void 0?t:typeof h=="function"?(u=h(n))!==null&&u!==void 0?u:t:h??t}return(a=r)!==null&&a!==void 0?a:t}function ui(r,n){var t={};if(!r)return t;var e=Array.isArray(r)?r:[r],a=$(e),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;if("when"in s&&"then"in s){var o=s.when(n),l=o?s.then:s.else;l&&Se(l)==="object"&&Sr(t,l,n)}else if("whenState"in s&&"then"in s){var u=ur(s.whenState,n),d=u?s.then:s.else;d&&Se(d)==="object"&&Sr(t,d,n)}else Sr(t,s,n)}}catch(c){a.e(c)}finally{a.f()}return t}function Sr(r,n,t){for(var e=0,a=Object.entries(n);e<a.length;e++){var i=ke(a[e],2),s=i[0],o=i[1];Ta.has(s)||(r[s]=dd(o,t))}}var Sa=(function(r){function n(){var t;return be(this,n),t=Oe(this,n),t.rawEmitter=t,t}return Ue(n,r),ye(n)})(ga.EventEmitter),cd=Bu;function di(r,n){var t=n.size;if(t!==0){var e=r.length;r.length+=t;var a=0;n.forEach(function(i){r[e+a]=i,a++})}}function hd(r){r=r||{};for(var n=0,t=arguments.length<=1?0:arguments.length-1;n<t;n++){var e=n+1<1||arguments.length<=n+1?void 0:arguments[n+1];e&&Object.assign(r,e)}return r}function mn(r,n){for(var t in n)if(Object.prototype.hasOwnProperty.call(n,t)&&n[t]!==r[t])return!0;return!1}function fd(r,n){var t=r,e=n;for(var a in t)if(Object.prototype.hasOwnProperty.call(t,a)&&t[a]!==e[a])return!1;for(var i in e)if(Object.prototype.hasOwnProperty.call(e,i)&&e[i]!==t[i])return!1;return!0}function Xt(r,n,t){t?r.add(n):r.delete(n)}var Er,ci;function dr(){return ci||(ci=1,Er=function(n){return n!==null&&typeof n=="object"&&typeof n.addUndirectedEdgeWithKey=="function"&&typeof n.dropNode=="function"&&typeof n.multi=="boolean"}),Er}var gd=dr();const pd=fa(gd);var vd={easing:"quadraticInOut",duration:150};function Bt(r){return r.labelVisibility==="visible"&&r.visibility!=="hidden"}function hi(r){return r.backdropVisibility==="visible"&&r.visibility!=="hidden"}function wr(r){return[r.rotationAlignment==="graph"?1:0,r.labelRotationAlignment==="graph"?1:0]}function fi(r,n,t){var e=r[n];if(e)for(var a=0;a<e.length;a++){var i=e[a];if(!(t<i.offset||t>=i.offset+i.count)){if(i.count===1)e.splice(a,1);else if(t===i.offset)i.offset++,i.count--;else if(t===i.offset+i.count-1)i.count--;else{var s=t+1,o=i.offset+i.count-s;i.count=t-i.offset,e.splice(a+1,0,{offset:s,count:o})}return}}}function gi(r,n,t){if(!r[n]){r[n]=[{offset:t,count:1}];return}for(var e=r[n],a=e.length,i=0;i<e.length;i++)if(t<e[i].offset){a=i;break}var s=a>0?e[a-1]:null,o=a<e.length?e[a]:null,l=s&&s.offset+s.count===t,u=o&&t+1===o.offset;l&&u?(s.count+=1+o.count,e.splice(a,1)):l?s.count++:u?(o.offset--,o.count++):e.splice(a,0,{offset:t,count:1})}function md(r){if(!pd(r))throw new Error("Sigma: invalid graph instance.")}function ea(r){var n=ke(r.x,2),t=n[0],e=n[1],a=ke(r.y,2),i=a[0],s=a[1],o=Math.max(e-t,s-i),l=(e+t)/2,u=(s+i)/2;(o===0||Math.abs(o)===1/0||isNaN(o))&&(o=1),isNaN(l)&&(l=0),isNaN(u)&&(u=0);var d=function(h){return{x:.5+(h.x-l)/o,y:.5+(h.y-u)/o}};return d.applyTo=function(c){c.x=.5+(c.x-l)/o,c.y=.5+(c.y-u)/o},d.inverse=function(c){return{x:l+o*(c.x-.5),y:u+o*(c.y-.5)}},d.ratio=o,d}var Ea={hideEdgesOnMove:!1,hideLabelsOnMove:!1,renderLabels:!0,renderEdgeLabels:!1,edgeLabelAnchors:"nodeLabels",enableEdgeEvents:!1,nodeLabelEvents:!1,edgeLabelEvents:!1,pickingDownSizingRatio:2,nodePickingPadding:0,edgePickingPadding:4,labelPickingPadding:10,stagePadding:30,minEdgeThickness:1.7,antiAliasingFeather:1,antialiasEdges:!0,antialiasNodes:!0,dragTimeout:100,draggedEventsTolerance:3,inertiaDuration:200,inertiaRatio:3,zoomDuration:250,zoomingRatio:1.7,doubleClickTimeout:300,doubleClickZoomingRatio:2.2,doubleClickZoomingDuration:200,tapMoveTolerance:10,zoomToSizeRatioFunction:Math.sqrt,itemSizesReference:"positions",autoRescale:!0,autoRescaleContent:"positions",enableNodeDrag:!1,getDraggedNodes:function(n){return[n]},dragPositionToAttributes:null,labelDensity:1,labelGridCellSize:100,labelRenderedSizeThreshold:6,labelPixelSnapping:!0,minCameraRatio:null,maxCameraRatio:null,enableCameraZooming:!0,enableCameraPanning:!0,enableCameraRotation:!0,enableCameraMouseRotation:!0,cameraPanBoundaries:null,gestureTarget:"graph",sharedGestureWheelMessage:"Use Ctrl + scroll to zoom the graph",sharedGestureAppleWheelMessage:"Use ⌘ + scroll to zoom the graph",sharedGestureTouchMessage:"Use two fingers to move the graph",allowInvalidContainer:!1,DEBUG_displayPickingLayer:!1,DEBUG_logShaders:!1,DEBUG_logRenderStats:!1,DEBUG_gpuTimerQueries:!1};function Ar(r){if(typeof r.labelDensity!="number"||r.labelDensity<0)throw new Error("Settings: invalid `labelDensity`. Expecting a positive number.");var n=r.minCameraRatio,t=r.maxCameraRatio;if(typeof n=="number"&&typeof t=="number"&&t<n)throw new Error("Settings: invalid camera ratio boundaries. Expecting `maxCameraRatio` to be greater than `minCameraRatio`.")}function bd(r){return hd({},Ea,r)}var yd=new Set(["italic","oblique"]),xd=new Set(["bold","bolder","lighter"]);function Rr(r){for(var n="normal",t="normal",e=r.trim(),a=e.split(/\s+/),i=0,s=0;s<a.length;s++){var o=a[s].toLowerCase();if(yd.has(o))t=o,i=s+1;else if(xd.has(o)||/^\d{3}$/.test(o))n=o,i=s+1;else if(o==="normal")i=s+1;else break}var l=a.slice(i).join(" ");return{family:l||e,weight:n,style:t}}function kn(r,n,t){var e=document.createElement(r);if(n)for(var a in n)e.style[a]=n[a];if(t)for(var i in t)e.setAttribute(i,t[i]);return e}function ta(){return typeof window.devicePixelRatio<"u"?window.devicePixelRatio:1}function _d(r){var n=r.type===WebGL2RenderingContext.FLOAT&&!r.normalized,t=r.type===WebGL2RenderingContext.UNSIGNED_BYTE&&r.size===4&&r.normalized;if(!n&&!t)throw new Error('Attribute "'.concat(r.name,'" is invalid: only non-normalized FLOAT and normalized UNSIGNED_BYTE with size 4 are supported.'));return r.normalized?1:r.size}function Dr(r){var n=0;return r.forEach(function(t){return n+=_d(t)}),n}function ts(r,n,t){var e=r==="VERTEX"?n.VERTEX_SHADER:n.FRAGMENT_SHADER,a=n.createShader(e);if(a===null)throw new Error("loadShader: error while creating the shader");n.shaderSource(a,t),n.compileShader(a);var i=n.getShaderParameter(a,n.COMPILE_STATUS);if(!i){var s=n.getShaderInfoLog(a);throw n.deleteShader(a),new Error(`loadShader: error while compiling the shader:
`.concat(s,`
`).concat(t))}return a}function wa(r,n){return ts("VERTEX",r,n)}function Aa(r,n){return ts("FRAGMENT",r,n)}function Ra(r,n){var t=r.createProgram();if(t===null)throw new Error("loadProgram: error while creating the program.");var e,a;for(e=0,a=n.length;e<a;e++)r.attachShader(t,n[e]);r.linkProgram(t);var i=r.getProgramParameter(t,r.LINK_STATUS);if(!i){var s=r.getProgramInfoLog(t);throw r.deleteProgram(t),new Error("loadProgram: error while linking the program: ".concat(s))}return t}function pi(r){var n=r.gl,t=r.buffer,e=r.program,a=r.vertexShader,i=r.fragmentShader;n.deleteShader(a),n.deleteShader(i),n.deleteProgram(e),n.deleteBuffer(t)}function Ge(r){return r%1===0?r.toFixed(1):r.toString()}var ar=new Map,ns=new Map,Td=0;function rs(r,n){var t,e=(t=r.variables)===null||t===void 0||(t=t[n.source||n.name.replace(/^a_/,"")])===null||t===void 0?void 0:t.default,a=typeof e=="number"?e:typeof n.defaultValue=="number"?n.defaultValue:0;return Ge(a)}function cr(r,n,t){var e,a=arguments.length>3&&arguments[3]!==void 0?arguments[3]:function(s){return"v_".concat(s.name.replace(/^a_/,""))},i=[n,t].concat(le(r.uniforms.filter(function(s){return s.type==="float"}).map(function(s){var o;return Ge((o=s.value)!==null&&o!==void 0?o:0)})),le(((e=r.attributes)!==null&&e!==void 0?e:[]).map(a)));return"sdf_".concat(r.name,"(").concat(i.join(", "),")")}function Sd(r){var n,t=r.name,e=r.uniforms.filter(function(s){return s.type==="float"&&s.value!==void 0&&s.value!==0}).map(function(s){return"".concat(s.name.replace("u_",""),"=").concat(s.value)}).sort(),a=((n=r.attributes)!==null&&n!==void 0?n:[]).map(function(s){var o;return"".concat(s.name,"@").concat((o=s.source)!==null&&o!==void 0?o:"","=").concat(rs(r,s))}),i=[].concat(le(e),le(a));return i.length>0&&(t+="#"+i.join("#")),t}function Ed(r){var n=Sd(r);if(!ar.has(n)){var t={},e=$(r.uniforms),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.type==="float"&&i.value!==void 0&&(t[i.name]=i.value)}}catch(s){e.e(s)}finally{e.f()}ar.set(n,{shape:r,uniformValues:t,slug:n}),ns.set(n,Td++)}return n}function Qn(r){var n;return(n=ns.get(r))!==null&&n!==void 0?n:-1}function as(r){var n=[],t=new Set,e=new Set,a=/mat2 rotate2D\(float angle\)\s*\{[^}]+\}/,i=$(r),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if(!e.has(o.name)){e.add(o.name);var l=o.glsl;a.test(l)&&(t.has("rotate2D")?l=l.replace(a,""):t.add("rotate2D")),n.push(l)}}}catch(u){i.e(u)}finally{i.f()}return n.join(`
`)}function wd(){return as(Array.from(ar.values()).map(function(r){return r.shape}))}function Ad(r){var n=Array.from(ar.entries());if(n.length===0)return`
float querySDF(int shapeId, vec2 uv, float size) {
  return length(uv) - size;
}
`;var t=n.map(function(e,a){var i=ke(e,2),s=i[0],o=i[1].shape,l=cr(o,"uv","size",function(u){var d=u.name.replace(/^a_/,"");return r!=null&&r.has(d)?"g_".concat(d):rs(o,u)});return"    case ".concat(a,": return ").concat(l,"; // ").concat(s)}).join(`
`);return`
float querySDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(t,`
    default: return length(uv) - size;
  }
}
`)}function Da(r){return as(r)}function Pn(r){return le(new Map(r.flatMap(function(n){return n.uniforms}).map(function(n){return[n.name,n]})).values())}function Rd(r,n){if(r.length===0)return`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  context.sdf = length(uv) - size;
  context.inradiusFactor = 1.0;
}
`;var t=function(c){return cr(c,"uv","size")},e=function(c){var h,f;return(h=c.inradiusFactorGLSL)!==null&&h!==void 0?h:Ge((f=c.inradiusFactor)!==null&&f!==void 0?f:1)};if(r.length===1){var a=r[0];return`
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
`)}var En={right:0,left:1,above:2,below:3,over:4},Ln=5,vi=3,is=`
float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
float nodeRadiusGraphSpace = nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
float nodeRadiusNDC = nodeRadiusGraphSpace * matrixScaleX;
float nodeRadiusPixels = nodeRadiusNDC * u_resolution.x / 2.0;
`,os=`
mat2 rotate2D(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, -s, s, c);
}
`,ss=`
vec2 getLabelDirection(float positionMode) {
  if (positionMode < 0.5) return vec2(1.0, 0.0);   // Right
  if (positionMode < 1.5) return vec2(-1.0, 0.0);  // Left
  if (positionMode < 2.5) return vec2(0.0, -1.0);  // Above
  if (positionMode < 3.5) return vec2(0.0, 1.0);   // Below
  return vec2(0.0);                                 // Over (centered)
}
`,Dd=`
float sdfBox(vec2 p, vec2 halfSize) {
  vec2 d = abs(p) - halfSize;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
`,Cd=`
float sdfRotatedBox(vec2 p, vec2 halfSize, float angle) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfBox(rotatedP, halfSize);
}
`,kd=`
float sdfRoundedBox(vec2 p, vec2 halfSize, float radius) {
  vec2 d = abs(p) - halfSize + radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}
`,Ld=`
float sdfRoundedRotatedBox(vec2 p, vec2 halfSize, float angle, float radius) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfRoundedBox(rotatedP, halfSize, radius);
}
`,ls=`
vec2 labelBoxCenter(float positionMode, float labelStart, vec2 halfSize, float textHalfY) {
  if (positionMode < 0.5) return vec2(labelStart + halfSize.x, 0.0);    // right
  if (positionMode < 1.5) return vec2(-(labelStart + halfSize.x), 0.0); // left
  if (positionMode < 2.5) return vec2(0.0, -(labelStart + textHalfY));  // above
  if (positionMode < 3.5) return vec2(0.0, labelStart + textHalfY);     // below
  return vec2(0.0);                                                     // over
}
`,Ca=2,Tt=`
vec4 readNodeData(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(Ca,`;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),Ht=`
vec4 readNodeFlags(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(Ca,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),Pd=`
vec4 readNodeColor(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(Ca,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  vec4 texel = texelFetch(nodeDataTexture, coord, 0);
  float r = floor(texel.b / 65536.0);
  float g = floor(mod(texel.b, 65536.0) / 256.0);
  float b = mod(texel.b, 256.0);
  return vec4(r / 255.0, g / 255.0, b / 255.0, texel.a);
}
`),un=`
vec4 readFrameTexel(sampler2D frameTexture, int frameTextureWidth, int index) {
  ivec2 coord = ivec2(index % frameTextureWidth, index / frameTextureWidth);
  return texelFetch(frameTexture, coord, 0);
}
`;function Id(r,n){var t=function(s){return cr(s,"uv","size")};if(r.length===1)return{code:mi(t(r[0])),multiShape:!1};var e=r.map(function(i,s){return"    case ".concat(n?n[s]:s,": return ").concat(t(i),";")}).join(`
`),a=`
float queryShapeSDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(e,`
    default: return `).concat(t(r[0]),`;
  }
}
int g_shapeId;
`).concat(mi("queryShapeSDF(g_shapeId, uv, size)"),`
`);return{code:a,multiShape:!0}}function mi(r){return`
float findEdgeDistance(vec2 direction, float size) {
  float lo = 0.0, hi = 2.0;
  for (int i = 0; i < 8; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 uv = direction * mid;
    if (`.concat(r,` < 0.0) lo = mid; else hi = mid;
  }
  return (lo + hi) * 0.5;
}
`)}function Fd(r,n){for(;!{}.hasOwnProperty.call(r,n)&&(r=en(r))!==null;);return r}function na(){return na=typeof Reflect<"u"&&Reflect.get?Reflect.get.bind():function(r,n,t){var e=Fd(r,n);if(e){var a=Object.getOwnPropertyDescriptor(e,n);return a.get?a.get.call(arguments.length<3?r:t):a.value}},na.apply(null,arguments)}function Be(r,n,t,e){var a=na(en(r.prototype),n,t);return typeof a=="function"?function(i){return a.apply(t,i)}:a}var Nd=1024,Gd=1.5,us=-1,ka=(function(){function r(n,t){var e=arguments.length>2&&arguments[2]!==void 0?arguments[2]:Nd;be(this,r),F(this,"texture",null),F(this,"dirty",!1),F(this,"dirtyRangeStart",1/0),F(this,"dirtyRangeEnd",-1),F(this,"indexMap",new Map),F(this,"freeIndices",[]),F(this,"nextIndex",0),this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.TEXELS_PER_ITEM=t,this.capacity=this.roundUpToPowerOfTwo(e);var a=this.computeTextureDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.data=new Float32Array(this.textureWidth*this.textureHeight*4),this.createTexture()}return ye(r,[{key:"computeTextureDimensions",value:function(t){var e=t*this.TEXELS_PER_ITEM,a=Math.min(e,this.maxTextureSize),i=Math.ceil(e/a);return{width:a,height:i}}},{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"createTexture",value:function(){var t=this.gl;this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,t.RGBA32F,this.textureWidth,this.textureHeight,0,t.RGBA,t.FLOAT,this.data),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.bindTexture(t.TEXTURE_2D,null)}},{key:"resize",value:function(t){if(!(t<=this.capacity)){var e=this.roundUpToPowerOfTwo(Math.ceil(t*Gd)),a=this.gl,i=this.computeTextureDimensions(e),s=new Float32Array(i.width*i.height*4);s.set(this.data),this.texture&&a.deleteTexture(this.texture),this.data=s,this.capacity=e,this.textureWidth=i.width,this.textureHeight=i.height,this.createTexture(),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.nextIndex}}},{key:"allocate",value:function(t){var e=this.indexMap.get(t);if(e!==void 0)return e;var a;return this.freeIndices.length>0?a=this.freeIndices.pop():(a=this.nextIndex++,a>=this.capacity&&this.resize(a+1)),this.indexMap.set(t,a),a}},{key:"free",value:function(t){var e=this.indexMap.get(t);if(e!==void 0){this.indexMap.delete(t),this.freeIndices.push(e);for(var a=e*this.TEXELS_PER_ITEM*4,i=0;i<this.TEXELS_PER_ITEM*4;i++)this.data[a+i]=0;this.markDirty(e)}}},{key:"getIndex",value:function(t){var e;return(e=this.indexMap.get(t))!==null&&e!==void 0?e:-1}},{key:"has",value:function(t){return this.indexMap.has(t)}},{key:"markDirty",value:function(t){this.dirty=!0,this.dirtyRangeStart=Math.min(this.dirtyRangeStart,t),this.dirtyRangeEnd=Math.max(this.dirtyRangeEnd,t+1)}},{key:"upload",value:function(){if(!(!this.dirty||!this.texture)){var t=this.gl,e=this.textureWidth;t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture);var a=this.dirtyRangeStart*this.TEXELS_PER_ITEM,i=Math.min(this.dirtyRangeEnd*this.TEXELS_PER_ITEM,this.capacity*this.TEXELS_PER_ITEM);if(a<i)for(var s=Math.floor(a/e),o=Math.floor((i-1)/e),l=s;l<=o;l++){var u=l*e,d=Math.min(u+e,this.capacity*this.TEXELS_PER_ITEM),c=Math.max(a,u),h=Math.min(i,d);if(c<h){var f=c-u,v=h-c,_=this.data.subarray(c*4,h*4);t.texSubImage2D(t.TEXTURE_2D,0,f,l,v,1,t.RGBA,t.FLOAT,_)}}t.bindTexture(t.TEXTURE_2D,null),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getCapacity",value:function(){return this.capacity}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"getTexelsPerItem",value:function(){return this.TEXELS_PER_ITEM}},{key:"getCount",value:function(){return this.indexMap.size}},{key:"getHighWaterMark",value:function(){return this.nextIndex}},{key:"isDirty",value:function(){return this.dirty}},{key:"clear",value:function(){this.indexMap.clear(),this.freeIndices=[],this.nextIndex=0,this.data.fill(0),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.capacity}},{key:"restore",value:function(){this.createTexture(),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}},{key:"kill",value:function(){this.texture&&(this.gl.deleteTexture(this.texture),this.texture=null),this.indexMap.clear(),this.freeIndices=[]}}])})();function at(r){var n={},t={},e=0,a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");d in n||(n[d]=e,t[d]=u,e+=u.size)}}catch(c){o.e(c)}finally{o.f()}}}catch(c){a.e(c)}finally{a.f()}return{floatsPerItem:e,texelsPerItem:Math.max(1,Math.ceil(e/4)),offsets:n,specs:t}}var hr=(function(r){function n(t,e,a){var i;return be(this,n),i=Oe(this,n,[t,e.texelsPerItem,a]),i.floatsPerItem=e.floatsPerItem,i}return Ue(n,r),ye(n,[{key:"updateAllAttributes",value:function(e,a){var i=this.indexMap.get(e);i===void 0&&(i=this.allocate(e));for(var s=i*this.TEXELS_PER_ITEM*4,o=Math.min(a.length,this.floatsPerItem),l=0;l<o;l++)this.data[s+l]=a[l];this.markDirty(i)}},{key:"updateAllAttributesAtRow",value:function(e,a){e>=this.capacity&&this.resize(e+1);for(var i=e*this.TEXELS_PER_ITEM*4,s=Math.min(a.length,this.floatsPerItem),o=0;o<s;o++)this.data[i+o]=a[o];this.markDirty(e)}}])})(ka);function fr(r,n,t){for(var e=[],a=new Set,i=0;i<r.length;i++){var s=r[i],o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");if(!a.has(d)){a.add(d);var c=n.offsets[d];if(c!==void 0){var h=t?.get(i);e.push({sourceKey:u.source||d,packedOffset:c,size:u.size,isColor:u.size===4&&!!u.normalized,defaultNum:typeof u.defaultValue=="number"?u.defaultValue:u.defaultValue===!0?1:0,defaultColor:typeof u.defaultValue=="string"?u.defaultValue:"",sourceIndex:i,hasLifecycleHook:!!(h!=null&&h.getAttributeData)})}}}}catch(f){o.e(f)}finally{o.f()}}return e}function gr(r,n,t,e,a,i){t.fill(0);for(var s=0,o=r.length;s<o;s++){var l=r[s],u=l.packedOffset,d=void 0;if(l.hasLifecycleHook){var c=a.get(l.sourceIndex-i);d=c.getAttributeData(n,l.sourceKey),d===null&&(d=n[l.sourceKey])}else d=n[l.sourceKey];if(l.isColor){var h=typeof d=="string"?d:l.defaultColor||e,f=Ut(h),v=ke(f,4),_=v[0],b=v[1],g=v[2],x=v[3];t[u]=_/255,t[u+1]=b/255,t[u+2]=g/255,t[u+3]=x/255}else if(l.size===1)t[u]=typeof d=="number"?d:typeof d=="boolean"?d?1:0:l.defaultNum;else{var m=Array.isArray(d)?d:null;if(m)for(var p=0;p<l.size;p++){var y;t[u+p]=(y=m[p])!==null&&y!==void 0?y:0}}}}var Wn=["r","g","b","a"];function tn(r,n){var t=r.offsets,e=r.specs,a=r.texelsPerItem,i=r.floatsPerItem,s=Object.keys(t);if(s.length===0||i===0)return{fetchCode:"",varyingAssignments:""};var o=n.varPrefix,l=n.baseTexelExpr,u=n.textureWidthUniform,d=n.textureSamplerUniform,c=n.outputPrefix,h=c===void 0?"v_":c,f=[];f.push("  int ".concat(o,"BaseTexel = ").concat(l,";")),f.push("");for(var v=0;v<a;v++)f.push("  ivec2 ".concat(o,"Coord").concat(v," = ivec2((").concat(o,"BaseTexel + ").concat(v,") % ").concat(u,", (").concat(o,"BaseTexel + ").concat(v,") / ").concat(u,");")),f.push("  vec4 ".concat(o,"Texel").concat(v," = texelFetch(").concat(d,", ").concat(o,"Coord").concat(v,", 0);"));f.push("");for(var _=[],b=function(){var p=x[g],y=e[p],T=t[p],E=Math.floor(T/4),A=T%4,D="".concat(o,"Texel").concat(E),R="".concat(o,"Texel").concat(E+1),G="".concat(o,"Fetched_").concat(p);if(y.size===1)f.push("  float ".concat(G," = ").concat(D,".").concat(Wn[A],";"));else if(y.size===4&&A===0)f.push("  vec4 ".concat(G," = ").concat(D,";"));else{var k=A+y.size;if(k<=4){var S="vec".concat(y.size),N=Wn.slice(A,k).join("");f.push("  ".concat(S," ").concat(G," = ").concat(D,".").concat(N,";"))}else{var z=y.size===4?"vec4":"vec".concat(y.size),I=Wn.slice(A).map(function(L){return"".concat(D,".").concat(L)}),w=Wn.slice(0,k-4).map(function(L){return"".concat(R,".").concat(L)}),P=[].concat(le(I),le(w)).join(", ");f.push("  ".concat(z," ").concat(G," = ").concat(z,"(").concat(P,");"))}}_.push("  ".concat(h).concat(p," = ").concat(G,";"))},g=0,x=s;g<x.length;g++)b();return{fetchCode:f.join(`
`),varyingAssignments:_.join(`
`)}}function La(r,n,t){if(!(!n||t.type==="sampler2D"))switch(t.type){case"float":r.uniform1f(n,t.value);break;case"int":case"bool":r.uniform1i(n,t.value);break;case"vec2":r.uniform2fv(n,t.value);break;case"vec3":r.uniform3fv(n,t.value);break;case"vec4":r.uniform4fv(n,t.value);break;case"mat3":r.uniformMatrix3fv(n,!1,t.value);break;case"mat4":r.uniformMatrix4fv(n,!1,t.value);break}}var zd=F(F(F(F(F(F(F(F({},WebGL2RenderingContext.BOOL,1),WebGL2RenderingContext.BYTE,1),WebGL2RenderingContext.UNSIGNED_BYTE,1),WebGL2RenderingContext.SHORT,2),WebGL2RenderingContext.UNSIGNED_SHORT,2),WebGL2RenderingContext.INT,4),WebGL2RenderingContext.UNSIGNED_INT,4),WebGL2RenderingContext.FLOAT,4);function Bn(r){var n=r.match(/^(#version[^\n]*\n)/);return n?n[1]+`#define PICKING_MODE
`+r.slice(n[1].length):`#define PICKING_MODE
`+r}var Pt=(function(){function r(n,t,e){be(this,r),F(this,"floats",new Float32Array),F(this,"ints",new Uint32Array),F(this,"constantArray",new Float32Array),F(this,"capacity",0),F(this,"verticesCount",0),F(this,"bufferGeneration",0),F(this,"uploadedGeneration",new Map),F(this,"constantBufferGeneration",0),F(this,"uploadedConstantGeneration",new Map),F(this,"renderOffset",0),F(this,"renderCount",-1),F(this,"debugStats",{drawCalls:0,verticesDrawn:0,bufferUploadBytes:0}),F(this,"shadersLogged",!1),F(this,"pickProgram",null);var a=this.getDefinition();if(this.VERTICES=a.VERTICES,this.VERTEX_SHADER_SOURCE=a.VERTEX_SHADER_SOURCE,this.FRAGMENT_SHADER_SOURCE=a.FRAGMENT_SHADER_SOURCE,this.UNIFORMS=a.UNIFORMS,this.ATTRIBUTES=a.ATTRIBUTES,this.METHOD=a.METHOD,this.CONSTANT_ATTRIBUTES="CONSTANT_ATTRIBUTES"in a?a.CONSTANT_ATTRIBUTES:[],this.CONSTANT_DATA="CONSTANT_DATA"in a?a.CONSTANT_DATA:[],this.isInstanced="CONSTANT_ATTRIBUTES"in a,this.ATTRIBUTES_ITEMS_COUNT=Dr(this.ATTRIBUTES),this.STRIDE=this.VERTICES*this.ATTRIBUTES_ITEMS_COUNT,this.renderer=e,this.normalProgram=this.getProgramInfo("normal",n,a.VERTEX_SHADER_SOURCE,a.FRAGMENT_SHADER_SOURCE,null),this.pickProgram=this.getProgramInfo("pick",n,Bn(a.VERTEX_SHADER_SOURCE),Bn(a.FRAGMENT_SHADER_SOURCE),null),this.isInstanced){var i=Dr(this.CONSTANT_ATTRIBUTES);if(this.CONSTANT_DATA.length!==this.VERTICES)throw new Error("Program: error while getting constant data (expected ".concat(this.VERTICES," items, received ").concat(this.CONSTANT_DATA.length," instead)"));this.constantArray=new Float32Array(this.CONSTANT_DATA.length*i);for(var s=0;s<this.CONSTANT_DATA.length;s++){var o=this.CONSTANT_DATA[s];if(o.length!==i)throw new Error("Program: error while getting constant data (one vector has ".concat(o.length," items instead of ").concat(i,")"));for(var l=0;l<o.length;l++)this.constantArray[s*i+l]=o[l]}this.STRIDE=this.ATTRIBUTES_ITEMS_COUNT}}return ye(r,[{key:"kill",value:function(){pi(this.normalProgram),this.pickProgram&&pi(this.pickProgram)}},{key:"resetDebugStats",value:function(){this.debugStats.drawCalls=0,this.debugStats.verticesDrawn=0,this.debugStats.bufferUploadBytes=0}},{key:"getProgramInfo",value:function(t,e,a,i,s){var o=e.createBuffer();if(o===null)throw new Error("Program: error while creating the WebGL buffer.");var l=wa(e,a),u=Aa(e,i),d=Ra(e,[l,u]),c={};this.UNIFORMS.forEach(function(v){var _=e.getUniformLocation(d,v);_&&(c[v]=_)});var h={};this.ATTRIBUTES.forEach(function(v){h[v.name]=e.getAttribLocation(d,v.name)});var f;if(this.isInstanced&&(this.CONSTANT_ATTRIBUTES.forEach(function(v){h[v.name]=e.getAttribLocation(d,v.name)}),f=e.createBuffer(),f===null))throw new Error("Program: error while creating the WebGL constant buffer.");return{name:t,program:d,gl:e,frameBuffer:s,buffer:o,constantBuffer:f||{},uniformLocations:c,attributeLocations:h,isPicking:t==="pick",vertexShader:l,fragmentShader:u}}},{key:"bindProgram",value:function(t){var e=this,a=0,i=t.gl,s=t.buffer;if(this.isInstanced){if(i.bindBuffer(i.ARRAY_BUFFER,t.constantBuffer),a=0,this.CONSTANT_ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!1)}),this.uploadedConstantGeneration.get(t.constantBuffer)!==this.constantBufferGeneration){var l;i.bufferData(i.ARRAY_BUFFER,this.constantArray,i.STATIC_DRAW),this.uploadedConstantGeneration.set(t.constantBuffer,this.constantBufferGeneration),(l=this.renderer)!==null&&l!==void 0&&l.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.constantArray.byteLength)}if(i.bindBuffer(i.ARRAY_BUFFER,t.buffer),a=this.renderOffset*this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!0)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var u;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(u=this.renderer)!==null&&u!==void 0&&u.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}}else if(i.bindBuffer(i.ARRAY_BUFFER,s),a=0,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var o;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(o=this.renderer)!==null&&o!==void 0&&o.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}i.bindBuffer(i.ARRAY_BUFFER,null)}},{key:"unbindProgram",value:function(t){var e=this;this.isInstanced?(this.CONSTANT_ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!1)}),this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!0)})):this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t)})}},{key:"bindAttribute",value:function(t,e,a,i){var s=zd[t.type];if(typeof s!="number")throw new Error('Program.bind: yet unsupported attribute type "'.concat(t.type,'"'));var o=e.attributeLocations[t.name],l=e.gl;if(o!==-1){l.enableVertexAttribArray(o);var u=this.isInstanced?(i?this.ATTRIBUTES_ITEMS_COUNT:Dr(this.CONSTANT_ATTRIBUTES))*Float32Array.BYTES_PER_ELEMENT:this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT;l.vertexAttribPointer(o,t.size,t.type,t.normalized||!1,u,a),this.isInstanced&&i&&l.vertexAttribDivisor(o,1)}return t.size*s}},{key:"unbindAttribute",value:function(t,e,a){var i=e.attributeLocations[t.name],s=e.gl;i!==-1&&(s.disableVertexAttribArray(i),this.isInstanced&&a&&s.vertexAttribDivisor(i,0))}},{key:"reallocate",value:function(t){t!==this.capacity&&(this.capacity=t,this.verticesCount=this.VERTICES*t,this.floats=new Float32Array(this.isInstanced?this.capacity*this.ATTRIBUTES_ITEMS_COUNT:this.verticesCount*this.ATTRIBUTES_ITEMS_COUNT),this.ints=new Uint32Array(this.floats.buffer),this.invalidateBuffers())}},{key:"invalidateBuffers",value:function(){this.bufferGeneration++,this.constantBufferGeneration++}},{key:"hasNothingToRender",value:function(){return this.verticesCount===0}},{key:"setTypedUniform",value:function(t,e){var a;La(e.gl,(a=e.uniformLocations[t.name])!==null&&a!==void 0?a:null,t)}},{key:"renderProgram",value:function(t,e){var a=e.gl,i=e.program,s=e.isPicking;s?a.disable(a.BLEND):a.enable(a.BLEND),a.useProgram(i),this.setUniforms(t,e),this.drawWebGL(this.METHOD,e)}},{key:"render",value:function(t,e,a){var i;if(!this.shadersLogged&&(i=this.renderer)!==null&&i!==void 0&&i.getSetting("DEBUG_logShaders")&&(this.shadersLogged=!0,console.log("[sigma] DEBUG_logShaders: ".concat(this.constructor.name),{normal:{vertexShaderSource:this.VERTEX_SHADER_SOURCE,fragmentShaderSource:this.FRAGMENT_SHADER_SOURCE},pick:{vertexShaderSource:Bn(this.VERTEX_SHADER_SOURCE),fragmentShaderSource:Bn(this.FRAGMENT_SHADER_SOURCE)}})),!this.hasNothingToRender()){this.renderOffset=e??0,this.renderCount=a??-1;var s=this.normalProgram.gl;if(s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio),this.bindProgram(this.normalProgram),this.renderProgram(t,this.normalProgram),this.unbindProgram(this.normalProgram),this.pickProgram&&t.pickingFrameBuffer){var o=Math.ceil(t.width*t.pixelRatio/t.downSizingRatio),l=Math.ceil(t.height*t.pixelRatio/t.downSizingRatio);s.bindFramebuffer(s.FRAMEBUFFER,t.pickingFrameBuffer),s.viewport(0,0,o,l),this.bindProgram(this.pickProgram),this.renderProgram(t,this.pickProgram),this.unbindProgram(this.pickProgram),s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio)}}}},{key:"drawWebGL",value:function(t,e){var a,i=e.gl,s=this.renderCount>=0?this.renderCount:this.capacity;(a=this.renderer)!==null&&a!==void 0&&a.getSetting("DEBUG_logRenderStats")&&(this.debugStats.drawCalls++,this.debugStats.verticesDrawn+=s*this.VERTICES),this.isInstanced?i.drawArraysInstanced(t,0,this.VERTICES,s):i.drawArrays(t,this.renderOffset*this.VERTICES,s*this.VERTICES)}}])})(),Mt=2,Pa=7,Md={below:0,above:1,left:2,right:3};function Wd(){var r=`#version 300 es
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

`.concat(Tt,`
`).concat(Ht,`
`).concat(un,`
`).concat(ls,`
`).concat(os,`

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
  float gap = `).concat(Mt.toFixed(1),` * zoomScale * u_pixelRatio;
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
`);return r}var Bd=`#version 300 es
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
`;function Od(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:Ln,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Wd(),c=Bd,h=(function(f){function v(){var _;be(this,v);for(var b=arguments.length,g=new Array(b),x=0;x<b;x++)g[x]=arguments[x];return _=Oe(this,v,[].concat(g)),F(_,"totalCount",0),F(_,"bufferCapacity",0),_}return Ue(v,f),ye(v,[{key:"getDefinition",value:function(){var b=WebGL2RenderingContext,g=b.FLOAT,x=b.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:c,METHOD:x,UNIFORMS:["u_matrix","u_resolution","u_labelPixelSnapping","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_atlasTexture"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:g},{name:"a_atlasRect",size:4,type:g},{name:"a_attachmentSize",size:2,type:g},{name:"a_positionMode",size:1,type:g},{name:"a_attachmentPlacement",size:1,type:g},{name:"a_labelWidth",size:1,type:g},{name:"a_labelHeight",size:1,type:g},{name:"a_textHeight",size:1,type:g},{name:"a_labelAngle",size:1,type:g}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:g}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processAttachment",value:function(b,g){var x=this.floats,m=b*this.STRIDE;x[m++]=g.nodeIndex,x[m++]=g.atlasX,x[m++]=g.atlasY,x[m++]=g.atlasW,x[m++]=g.atlasH,x[m++]=g.attachWidth,x[m++]=g.attachHeight,x[m++]=g.positionMode,x[m++]=g.attachmentPlacement,x[m++]=g.labelWidth,x[m++]=g.labelHeight,x[m++]=g.textHeight,x[m++]=g.labelAngle}},{key:"setUniforms",value:function(b,g){var x=g.gl,m=g.uniformLocations;x.uniformMatrix3fv(m.u_matrix,!1,b.matrix),x.uniform2f(m.u_resolution,b.width*b.pixelRatio,b.height*b.pixelRatio),x.uniform1f(m.u_labelPixelSnapping,b.labelPixelSnapping),x.uniform1f(m.u_sizeRatio,b.sizeRatio),x.uniform1f(m.u_correctionRatio,b.correctionRatio),x.uniform1f(m.u_cameraAngle,b.cameraAngle),x.uniform1f(m.u_pixelRatio,b.pixelRatio),x.uniform1f(m.u_labelMargin,v.labelMargin),x.uniform1f(m.u_zoomLabelSizeRatio,1/u(b.zoomRatio)),x.uniform1i(m.u_nodeDataTexture,b.nodeDataTextureUnit),x.uniform1i(m.u_nodeDataTextureWidth,b.nodeDataTextureWidth),x.uniform1i(m.u_nodeFrameTexture,b.nodeFrameTextureUnit),x.uniform1i(m.u_nodeFrameTextureWidth,b.nodeFrameTextureWidth),x.uniform1i(m.u_atlasTexture,Pa)}},{key:"reallocateAttachments",value:function(b){this.totalCount=b,b>this.bufferCapacity&&(this.bufferCapacity=Math.max(b,Math.ceil(this.bufferCapacity*1.5)||10),Be(v,"reallocate",this)([this.bufferCapacity]))}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(b,g){var x=g.gl;this.totalCount!==0&&x.drawArraysInstanced(b,0,this.VERTICES,this.totalCount)}}])})(Pt);return F(h,"labelMargin",l),new h(r,n,t)}var kt=5;function pr(r,n){return[].concat(le(n),le(r.map(function(t){var e;return{attributes:(e=t.attributes)!==null&&e!==void 0?e:[]}})))}function dn(r,n){var t=at(pr(r,n)),e=new Set(r.flatMap(function(u){var d;return(d=u.attributes)!==null&&d!==void 0?d:[]}).map(function(u){return u.name.replace(/^a_/,"")})),a={},i={},s=$(e),o;try{for(s.s();!(o=s.n()).done;){var l=o.value;a[l]=t.offsets[l],i[l]=t.specs[l]}}catch(u){s.e(u)}finally{s.f()}return Z(Z({},t),{},{offsets:a,specs:i})}function Ud(r,n){var t=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pickingPadding","u_nodeDataTexture","u_layerAttributeTexture"]),e=new Set,a=r.flatMap(function(f){return f.uniforms}).filter(function(f){return t.has(f.name)||e.has(f.name)?!1:(e.add(f.name),!0)}).map(function(f){return"uniform ".concat(f.type," ").concat(f.name,";")}).join(`
`),i=n.flatMap(function(f){return f.uniforms}).filter(function(f){return t.has(f.name)||e.has(f.name)?!1:(e.add(f.name),!0)}).map(function(f){return"uniform ".concat(f.type," ").concat(f.name,";")}).join(`
`),s=pr(r,n),o=new Set,l=s.flatMap(function(f){return f.attributes}).filter(function(f){var v=f.name.replace(/^a_/,"");return o.has(v)?!1:(o.add(v),!0)}).map(function(f){var v=f.name.replace(/^a_/,""),_=f.size===1?"float":"vec".concat(f.size);return"out ".concat(_," v_").concat(v,";")}).join(`
`),u=tn(at(s),{varPrefix:"layer",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),d=u.fetchCode,c=u.varyingAssignments,h=`#version 300 es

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
`).concat(Tt,`
`).concat(Ht,`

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
`);return h}function jd(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:!0,a=n.map(function(v,_){var b="layer_".concat(v.name),g=[].concat(le(v.attributes.map(function(x){return"v_".concat(x.name.replace(/^a_/,""))})),le(v.uniforms.map(function(x){return x.name}))).join(", ");return"  // Layer ".concat(_+1,": ").concat(v.name,`
  color = blendOver(color, `).concat(b,"(").concat(g,"));")}).join(`

`),i=new Set(["u_correctionRatio"]),s=new Set,o=r.flatMap(function(v){return v.uniforms}).filter(function(v){return i.has(v.name)||s.has(v.name)?!1:(s.add(v.name),!0)}).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),l=n.flatMap(function(v){return v.uniforms}).filter(function(v){return i.has(v.name)||s.has(v.name)?!1:(s.add(v.name),!0)}).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),u=new Set,d=pr(r,n).flatMap(function(v){return v.attributes}).filter(function(v){var _=v.name.replace(/^a_/,"");return u.has(_)?!1:(u.add(_),!0)}).map(function(v){var _=v.name.replace(/^a_/,""),b=v.size===1?"float":"vec".concat(v.size);return"in ".concat(b," v_").concat(_,";")}).join(`
`),c=Da(r),h=Rd(r,t),f=`#version 300 es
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
`);return f}function Hd(r,n){var t=new Set;return t.add("u_matrix"),t.add("u_sizeRatio"),t.add("u_correctionRatio"),t.add("u_cameraAngle"),t.add("u_pickingPadding"),t.add("u_nodeDataTexture"),t.add("u_nodeDataTextureWidth"),t.add("u_layerAttributeTexture"),t.add("u_layerAttributeTextureWidth"),t.add("u_layerAttributeTexelsPerNode"),r.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),n.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),Array.from(t)}function $d(r){var n=WebGL2RenderingContext,t=n.UNSIGNED_BYTE,e=n.FLOAT;return[{name:"a_nodeIndex",size:1,type:e},{name:"a_id",size:4,type:t,normalized:!0},{name:"a_opacity",size:1,type:e}]}function bi(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=r.antialias,i=a===void 0?!0:a;return{vertexShader:Ud(n,t),fragmentShader:jd(n,t,e,i),uniforms:Hd(n,t),attributes:$d()}}function ds(r,n,t){var e=dn(r,n),a=e.specs;return Object.keys(a).map(function(i){return"flat ".concat(t," ").concat(a[i].size===1?"float":"vec".concat(a[i].size)," v_").concat(i,";")}).join(`
`)}function Vd(r){var n,t,e=r.shapes,a=r.layers,i=r.shapeGlobalIds,s=tn(dn(e,a),{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),o=e.length===1?"float inradiusFactor = ".concat(Ge((n=e[0].inradiusFactor)!==null&&n!==void 0?n:1),";"):"float inradiusFactor = ".concat(Ge((t=e[0].inradiusFactor)!==null&&t!==void 0?t:1),`;
  switch (int(shapeId)) {
`).concat(e.map(function(u,d){var c,h=i?i[d]:d;return"    case ".concat(h,": inradiusFactor = ").concat(Ge((c=u.inradiusFactor)!==null&&c!==void 0?c:1),"; break;")}).join(`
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
`.concat(ds(e,a,"out"),`

`).concat(Tt,`
`).concat(Ht,`
`).concat(un,`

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

  `).concat(is,`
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
`);return l}function qd(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=Da(n),i=Pn(n).map(function(h){return"uniform ".concat(h.type," ").concat(h.name,";")}).join(`
`),s=function(f){return cr(f,"nodeUV","1.0")},o;if(n.length===1)o="float nodeSdfNormalized = ".concat(s(n[0]),";");else{var l=n.map(function(h,f){var v=e?e[f]:f;return"    case ".concat(v,": nodeSdfNormalized = ").concat(s(h),"; break;")}).join(`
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
`.concat(ds(n,t,"in"),`

uniform float u_cameraAngle;
`).concat(i,`

layout(location = 0) out vec4 fragColor;
layout(location = 1) out vec4 fragPicking;

`).concat(a,`
`).concat(Dd,`
`).concat(Cd,`
`).concat(kd,`
`).concat(Ld,`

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
`);return c}function Xd(r){var n=["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"],t=$(Pn(r)),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.includes(a.name)||n.push(a.name)}}catch(i){t.e(i)}finally{t.f()}return n}function Yd(r){return{vertexShader:Vd(r),fragmentShader:qd(r),uniforms:Xd(r.shapes)}}function Kd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=e.shapes,u=e.layers,d=e.getAttributeTexture,c=e.shapeGlobalIds;if(l.length===0)throw new Error("createBackdropProgram: at least one shape must be provided in 'shapes'");var h=(a=o.margin)!==null&&a!==void 0?a:5,f=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},v={shapes:l,layers:u,shapeGlobalIds:c},_=Yd(v),b=(function(g){function x(){var m;be(this,x);for(var p=arguments.length,y=new Array(p),T=0;T<p;T++)y[T]=arguments[T];return m=Oe(this,x,[].concat(y)),F(m,"totalBackdropCount",0),F(m,"bufferCapacity",0),m}return Ue(x,g),ye(x,[{key:"getDefinition",value:function(){var p=WebGL2RenderingContext,y=p.FLOAT,T=p.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:_.vertexShader,FRAGMENT_SHADER_SOURCE:_.fragmentShader,METHOD:T,UNIFORMS:_.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:y},{name:"a_labelWidth",size:1,type:y},{name:"a_labelHeight",size:1,type:y},{name:"a_textHeight",size:1,type:y},{name:"a_positionMode",size:1,type:y},{name:"a_labelAngle",size:1,type:y},{name:"a_backdropColor",size:4,type:y},{name:"a_backdropShadowColor",size:4,type:y},{name:"a_backdropShadowBlur",size:1,type:y},{name:"a_backdropPadding",size:1,type:y},{name:"a_backdropBorderColor",size:4,type:y},{name:"a_backdropExtra",size:4,type:y},{name:"a_labelBoxOffset",size:2,type:y}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:y}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processBackdrop",value:function(p,y){var T=this.floats,E=this.STRIDE,A=p*E;T[A++]=y.nodeIndex,T[A++]=y.labelWidth,T[A++]=y.labelHeight,T[A++]=y.textHeight,T[A++]=En[y.position],T[A++]=y.labelAngle,T[A++]=y.backdropColor[0],T[A++]=y.backdropColor[1],T[A++]=y.backdropColor[2],T[A++]=y.backdropColor[3],T[A++]=y.backdropShadowColor[0],T[A++]=y.backdropShadowColor[1],T[A++]=y.backdropShadowColor[2],T[A++]=y.backdropShadowColor[3],T[A++]=y.backdropShadowBlur,T[A++]=y.backdropPadding,T[A++]=y.backdropBorderColor[0],T[A++]=y.backdropBorderColor[1],T[A++]=y.backdropBorderColor[2],T[A++]=y.backdropBorderColor[3],T[A++]=y.backdropBorderWidth,T[A++]=y.backdropCornerRadius,T[A++]=y.backdropLabelPadding,T[A++]=y.backdropArea,T[A++]=y.labelBoxOffset[0],T[A++]=y.labelBoxOffset[1]}},{key:"setUniforms",value:function(p,y){var T=y.gl,E=y.uniformLocations;T.uniformMatrix3fv(E.u_matrix,!1,p.matrix),T.uniform1f(E.u_sizeRatio,p.sizeRatio),T.uniform1f(E.u_correctionRatio,p.correctionRatio),T.uniform1f(E.u_cameraAngle,p.cameraAngle),T.uniform2f(E.u_resolution,p.width*p.pixelRatio,p.height*p.pixelRatio),T.uniform1f(E.u_pixelRatio,p.pixelRatio),T.uniform1f(E.u_labelMargin,x.labelMargin),T.uniform1f(E.u_zoomLabelSizeRatio,1/f(p.zoomRatio)),T.uniform1f(E.u_labelPixelSnapping,p.labelPixelSnapping),T.uniform1i(E.u_nodeDataTexture,p.nodeDataTextureUnit),T.uniform1i(E.u_nodeDataTextureWidth,p.nodeDataTextureWidth),T.uniform1i(E.u_nodeFrameTexture,p.nodeFrameTextureUnit),T.uniform1i(E.u_nodeFrameTextureWidth,p.nodeFrameTextureWidth);var A=d();E.u_layerAttributeTexture&&A&&(A.bind(kt),T.uniform1i(E.u_layerAttributeTexture,kt),T.uniform1i(E.u_layerAttributeTextureWidth,A.getTextureWidth()),T.uniform1i(E.u_layerAttributeTexelsPerNode,A.getTexelsPerItem()));var D=$(Pn(l)),R;try{for(D.s();!(R=D.n()).done;){var G=R.value;this.setTypedUniform(G,y)}}catch(k){D.e(k)}finally{D.f()}}},{key:"hasNothingToRender",value:function(){return this.totalBackdropCount===0}},{key:"drawWebGL",value:function(p,y){var T=y.gl;this.totalBackdropCount!==0&&(this.isInstanced?T.drawArraysInstanced(p,0,this.VERTICES,this.totalBackdropCount):T.drawArrays(p,0,this.totalBackdropCount*this.VERTICES))}},{key:"reallocate",value:function(p){this.totalBackdropCount=p,p>this.bufferCapacity&&(this.bufferCapacity=Math.max(p,Math.ceil(this.bufferCapacity*1.5)||10),Be(x,"reallocate",this)([this.bufferCapacity]))}}])})(Pt);return F(b,"labelMargin",h),new b(r,n,t)}var cs=(function(r){function n(){var t;be(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Oe(this,n,[].concat(a)),F(t,"totalCharacterCount",0),F(t,"bufferCapacity",0),t}return Ue(n,r),ye(n,[{key:"processLabel",value:function(e,a,i){if(i.hidden||!i.text)return 0;for(var s=i.text,o=s.length,l=0;l<o;l++){var u=s[l];this.processCharacter(a+l,i,u,l)}return o}},{key:"hasNothingToRender",value:function(){return this.totalCharacterCount===0}},{key:"drawWebGL",value:function(e,a){var i=a.gl;this.totalCharacterCount!==0&&(this.isInstanced?i.drawArraysInstanced(e,0,this.VERTICES,this.totalCharacterCount):i.drawArrays(e,0,this.totalCharacterCount*this.VERTICES))}},{key:"reallocate",value:function(e){this.totalCharacterCount=e,e>this.bufferCapacity&&(this.bufferCapacity=Math.max(e,Math.ceil(this.bufferCapacity*1.5)||1e3),Be(n,"reallocate",this)([this.bufferCapacity]))}}])})(Pt);function Zd(){var r=`#version 300 es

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

`.concat(Tt,`
`).concat(Ht,`
`).concat(un,`
`).concat(ls,`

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

  `).concat(is,`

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
`);return r}var Qd=`#version 300 es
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
`;function Jd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:Ln,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Zd(),c=(function(h){function f(){var v;be(this,f);for(var _=arguments.length,b=new Array(_),g=0;g<_;g++)b[g]=arguments[g];return v=Oe(this,f,[].concat(b)),F(v,"totalCount",0),F(v,"bufferCapacity",0),v}return Ue(f,h),ye(f,[{key:"getDefinition",value:function(){var _=WebGL2RenderingContext,b=_.FLOAT,g=_.UNSIGNED_BYTE,x=_.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:Qd,METHOD:x,UNIFORMS:["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:b},{name:"a_id",size:4,type:g,normalized:!0},{name:"a_color",size:4,type:g,normalized:!0},{name:"a_labelWidth",size:1,type:b},{name:"a_labelHeight",size:1,type:b},{name:"a_textHeight",size:1,type:b},{name:"a_positionMode",size:1,type:b},{name:"a_labelAngle",size:1,type:b},{name:"a_padding",size:1,type:b}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:b}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processLabelBackground",value:function(_,b){var g=this.floats,x=this.ints,m=_*this.STRIDE;g[m++]=b.nodeIndex,x[m++]=b.id,g[m++]=b.color,g[m++]=b.labelWidth,g[m++]=b.labelHeight,g[m++]=b.textHeight,g[m++]=b.positionMode,g[m++]=b.labelAngle,g[m++]=b.padding}},{key:"setUniforms",value:function(_,b){var g=b.gl,x=b.uniformLocations;g.uniformMatrix3fv(x.u_matrix,!1,_.matrix),g.uniform1f(x.u_sizeRatio,_.sizeRatio),g.uniform1f(x.u_correctionRatio,_.correctionRatio),g.uniform1f(x.u_cameraAngle,_.cameraAngle),g.uniform2f(x.u_resolution,_.width*_.pixelRatio,_.height*_.pixelRatio),g.uniform1f(x.u_pixelRatio,_.pixelRatio),g.uniform1f(x.u_labelMargin,f.labelMargin),g.uniform1f(x.u_zoomLabelSizeRatio,1/u(_.zoomRatio)),g.uniform1f(x.u_labelPixelSnapping,_.labelPixelSnapping),g.uniform1f(x.u_pickingPadding,_.labelPickingPadding),g.uniform1i(x.u_nodeDataTexture,_.nodeDataTextureUnit),g.uniform1i(x.u_nodeDataTextureWidth,_.nodeDataTextureWidth),g.uniform1i(x.u_nodeFrameTexture,_.nodeFrameTextureUnit),g.uniform1i(x.u_nodeFrameTextureWidth,_.nodeFrameTextureWidth)}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(_,b){var g=b.gl;this.totalCount!==0&&g.drawArraysInstanced(g.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(_){this.totalCount=_,_>this.bufferCapacity&&(this.bufferCapacity=Math.max(_,Math.ceil(this.bufferCapacity*1.5)||10),Be(f,"reallocate",this)([this.bufferCapacity]))}}])})(Pt);return F(c,"labelMargin",l),new c(r,n,t)}var mt={fontSize:64,buffer:8,radius:24,cutoff:.25,maxTextureSize:2048,debounceTimeout:100},bn=2,wn=1e20;function ec(r,n,t,e,a){var i=r+a*4,s=document.createElement("canvas");s.width=i,s.height=i;var o=s.getContext("2d",{willReadFrequently:!0});return o.font="".concat(e," ").concat(t," ").concat(r,"px ").concat(n),o.textBaseline="alphabetic",o.textAlign="left",o.fillStyle="black",{ctx:o,canvasSize:i,gridOuter:new Float64Array(i*i),gridInner:new Float64Array(i*i),f:new Float64Array(i),z:new Float64Array(i+1),v:new Uint16Array(i)}}function tc(r,n,t,e,a){var i=r.ctx,s=r.canvasSize,o=i.measureText(n),l=o.width,u=o.actualBoundingBoxAscent,d=o.actualBoundingBoxDescent,c=o.actualBoundingBoxLeft,h=o.actualBoundingBoxRight,f=Math.ceil(u),v=Math.ceil(c),_=Math.max(0,Math.min(s-t,Math.ceil(c)+Math.ceil(h))),b=Math.min(s-t,f+Math.ceil(d)),g=_+2*t,x=b+2*t,m=Math.max(g*x,0),p=new Uint8ClampedArray(m),y={data:p,width:g,height:x,glyphWidth:_,glyphHeight:b,glyphTop:f,glyphLeft:v,glyphAdvance:l};if(_===0||b===0)return y;var T=r.gridInner,E=r.gridOuter;i.clearRect(t,t,_,b),i.fillText(n,t+v,t+f);var A=i.getImageData(t,t,_,b);E.fill(wn,0,m),T.fill(0,0,m);for(var D=0;D<b;D++)for(var R=0;R<_;R++){var G=A.data[4*(D*_+R)+3]/255;if(G!==0){var k=(D+t)*g+R+t;if(G===1)E[k]=0,T[k]=wn;else{var S=.5-G;E[k]=S>0?S*S:0,T[k]=S<0?S*S:0}}}yi(E,0,0,g,x,g,r.f,r.v,r.z),yi(T,t,t,_,b,g,r.f,r.v,r.z);for(var N=0;N<m;N++){var z=Math.sqrt(E[N])-Math.sqrt(T[N]);p[N]=Math.round(255-255*(z/e+a))}return y}function yi(r,n,t,e,a,i,s,o,l){for(var u=n;u<n+e;u++)xi(r,t*i+u,i,a,s,o,l);for(var d=t;d<t+a;d++)xi(r,d*i+n,1,e,s,o,l)}function xi(r,n,t,e,a,i,s){i[0]=0,s[0]=-wn,s[1]=wn,a[0]=r[n];for(var o=1,l=0,u=0;o<e;o++){a[o]=r[n+o*t];var d=o*o;do{var c=i[l];u=(a[o]-a[c]+d-c*c)/(o-c)/2}while(u<=s[l]&&--l>-1);l++,i[l]=o,s[l]=u,s[l+1]=wn}for(var h=0,f=0;h<e;h++){for(;s[f+1]<h;)f++;var v=i[f],_=h-v;r[n+h*t]=a[v]+_*_}}var nn=(function(r){function n(){var t,e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};return be(this,n),t=Oe(this,n),F(t,"fonts",new Map),F(t,"textures",[]),F(t,"cursor",{x:0,y:0,rowHeight:0,atlasIndex:0}),F(t,"pendingGlyphs",[]),F(t,"debounceTimer",null),t.options=Z(Z({},mt),e),t.canvas=document.createElement("canvas"),t.canvas.width=t.options.maxTextureSize,t.canvas.height=t.options.maxTextureSize,t.ctx=t.canvas.getContext("2d",{willReadFrequently:!0}),t.measureCanvas=document.createElement("canvas"),t.measureCtx=t.measureCanvas.getContext("2d"),t.textures.push(t.ctx.getImageData(0,0,1,1)),t}return Ue(n,r),ye(n,[{key:"getFontKey",value:function(e){return"".concat(e.family,"-").concat(e.weight,"-").concat(e.style)}},{key:"registerFont",value:function(e){var a=this.getFontKey(e);if(this.fonts.has(a))return a;var i=ec(this.options.fontSize,e.family,e.weight,e.style,this.options.buffer);return this.fonts.set(a,{descriptor:e,generator:i,glyphs:new Map}),a}},{key:"ensureGlyphs",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered. Call registerFont() first.'));var s=!1,o=$(e),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.codePointAt(0);d!==void 0&&(i.glyphs.has(d)||(this.pendingGlyphs.push({fontKey:a,charCode:d}),s=!0))}}catch(c){o.e(c)}finally{o.f()}s&&this.scheduleTextureGeneration()}},{key:"measureText",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered.'));var s=i.descriptor,o=s.family,l=s.weight,u=s.style;return this.measureCtx.font="".concat(u," ").concat(l," ").concat(this.options.fontSize,"px ").concat(o),this.measureCtx.measureText(e).width}},{key:"getGlyph",value:function(e,a){var i=this.fonts.get(a);if(i)return i.glyphs.get(e)}},{key:"getTextures",value:function(){return this.textures}},{key:"getFontCount",value:function(){return this.fonts.size}},{key:"getGlyphCount",value:function(){var e=0,a=$(this.fonts.values()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;e+=s.glyphs.size}}catch(o){a.e(o)}finally{a.f()}return e}},{key:"hasPendingGlyphs",value:function(){return this.pendingGlyphs.length>0}},{key:"flush",value:function(){this.debounceTimer&&(clearTimeout(this.debounceTimer),this.debounceTimer=null),this.generateTextures()}},{key:"destroy",value:function(){this.debounceTimer&&clearTimeout(this.debounceTimer),this.fonts.clear(),this.textures=[],this.pendingGlyphs=[],this.removeAllListeners()}},{key:"scheduleTextureGeneration",value:function(){var e=this;this.debounceTimer===null&&(this.options.debounceTimeout===null?this.generateTextures():this.debounceTimer=setTimeout(function(){e.debounceTimer=null,e.generateTextures()},this.options.debounceTimeout))}},{key:"generateTextures",value:function(){if(this.pendingGlyphs.length!==0){var e=this.options,a=e.maxTextureSize,i=e.buffer,s=e.radius,o=e.cutoff,l=$(this.pendingGlyphs),u;try{for(l.s();!(u=l.n()).done;){var d=u.value,c=d.fontKey,h=d.charCode,f=this.fonts.get(c);if(!(!f||f.glyphs.has(h))){var v=String.fromCodePoint(h),_=tc(f.generator,v,i,s,o),b=_.width,g=_.height;this.cursor.x+b+bn>a&&(this.cursor.x=0,this.cursor.y+=this.cursor.rowHeight+bn,this.cursor.rowHeight=0),this.cursor.y+g+bn>a&&(this.finalizeCurrentTexture(),this.cursor={x:0,y:0,rowHeight:0,atlasIndex:this.cursor.atlasIndex+1},this.ctx.clearRect(0,0,a,a));for(var x=_.data,m=new Uint8ClampedArray(b*g*4),p=0;p<x.length;p++){var y=p*4;m[y]=255,m[y+1]=255,m[y+2]=255,m[y+3]=x[p]}var T=new ImageData(m,b,g);this.ctx.putImageData(T,this.cursor.x,this.cursor.y);var E={charCode:h,width:_.glyphWidth,height:_.glyphHeight,bearingX:-_.glyphLeft-i,bearingY:_.glyphTop+i,advance:_.glyphAdvance,atlasX:this.cursor.x,atlasY:this.cursor.y,atlasWidth:b,atlasHeight:g,atlasIndex:this.cursor.atlasIndex};f.glyphs.set(h,E),this.cursor.x+=b+bn,this.cursor.rowHeight=Math.max(this.cursor.rowHeight,g)}}}catch(A){l.e(A)}finally{l.f()}this.finalizeCurrentTexture(),this.pendingGlyphs=[],this.emit(n.ATLAS_UPDATED_EVENT,{textures:this.textures,glyphCount:this.getGlyphCount()})}}},{key:"finalizeCurrentTexture",value:function(){var e=this.options.maxTextureSize,a=this.cursor.y>0||this.cursor.rowHeight>0,i=Math.min(e,Math.max(this.cursor.x,a?e:1)),s=Math.min(e,this.cursor.y+this.cursor.rowHeight+bn),o=this.ctx.getImageData(0,0,i,s);this.cursor.atlasIndex>=this.textures.length?this.textures.push(o):this.textures[this.cursor.atlasIndex]=o}}])})(ga.EventEmitter);F(nn,"ATLAS_UPDATED_EVENT","atlasUpdated");var nc=mt.fontSize;function rc(){var r=`  // -------------------------------------------------------------------------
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
const float ATLAS_FONT_SIZE = `.concat(Ge(nc),`;

// ============================================================================
// Helper Functions
// ============================================================================

`).concat(Tt,`
`).concat(Ht,`
`).concat(un,`
`).concat(ss,`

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
`);return n}function ac(){var r=`#version 300 es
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
`;return r}function ic(){return["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_pixelRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_zoomLabelSizeRatio","u_labelPixelSnapping"]}function oc(){return{vertexShader:rc(),fragmentShader:ac(),uniforms:ic()}}function sc(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:Ln,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=oc(),c=(function(h){function f(v,_,b){var g,x,m,p;if(be(this,f),p=Oe(this,f,[v,_,b]),F(p,"atlasTexture",null),F(p,"atlasNeedsUpdate",!1),F(p,"labelGlyphCache",new Map),p.atlasFontSize=mt.fontSize*ta(),p.atlasManager=new nn({fontSize:p.atlasFontSize}),p.gamma=.025,p.sdfBuffer=mt.cutoff,p.atlasTexture=v.createTexture(),!p.atlasTexture)throw new Error("NodeLabelProgram: failed to create atlas texture");v.bindTexture(v.TEXTURE_2D,p.atlasTexture),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_WRAP_S,v.CLAMP_TO_EDGE),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_WRAP_T,v.CLAMP_TO_EDGE),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_MIN_FILTER,v.LINEAR),v.texParameteri(v.TEXTURE_2D,v.TEXTURE_MAG_FILTER,v.LINEAR),v.bindTexture(v.TEXTURE_2D,null),p.atlasManager.on(nn.ATLAS_UPDATED_EVENT,function(){p.atlasNeedsUpdate=!0});var y={family:((g=o.font)===null||g===void 0?void 0:g.family)||"sans-serif",weight:((x=o.font)===null||x===void 0?void 0:x.weight)||"normal",style:((m=o.font)===null||m===void 0?void 0:m.style)||"normal"};return p.defaultFontKey=p.atlasManager.registerFont(y),p}return Ue(f,h),ye(f,[{key:"getDefinition",value:function(){var _=WebGL2RenderingContext,b=_.FLOAT,g=_.UNSIGNED_BYTE,x=_.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d.vertexShader,FRAGMENT_SHADER_SOURCE:d.fragmentShader,METHOD:x,UNIFORMS:d.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:b},{name:"a_charOffset",size:2,type:b},{name:"a_charSize",size:2,type:b},{name:"a_texCoords",size:4,type:b},{name:"a_color",size:4,type:g,normalized:!0},{name:"a_margin",size:1,type:b},{name:"a_positionMode",size:1,type:b},{name:"a_labelWidth",size:1,type:b},{name:"a_labelHeight",size:1,type:b},{name:"a_verticalCenter",size:1,type:b},{name:"a_textHeight",size:1,type:b},{name:"a_labelAngle",size:1,type:b}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:b}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(_,b){if(b.hidden||!b.text){this.labelGlyphCache.delete(_);return}var g=b.text,x=b.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(g,x);var m=[],p=[],y=0,T=0,E=0,A=$(g),D;try{for(A.s();!(D=A.n()).done;){var R=D.value,G=R.codePointAt(0);if(G===void 0){m.push(void 0),p.push(y);continue}var k=this.atlasManager.getGlyph(G,x);m.push(k),p.push(y),k&&(y+=k.advance,T=Math.max(T,k.bearingY),E=Math.max(E,k.atlasHeight-k.bearingY))}}catch(S){A.e(S)}finally{A.f()}this.labelGlyphCache.set(_,{glyphs:m,xOffsets:p,totalWidth:y,totalHeight:T+E,verticalCenterOffset:(T-E)/2})}},{key:"processCharacter",value:function(_,b,g,x){var m=this.floats,p=this.STRIDE,y=_*p,T=this.labelGlyphCache.get(b.parentKey);if(!T||!T.glyphs[x]){for(var E=0;E<p;E++)m[y+E]=0;return}var A=T.glyphs[x],D=T.xOffsets[x],R=b.size/this.atlasFontSize,G=vt(b.color),k=y;m[k++]=b.nodeIndex,m[k++]=(D+A.bearingX)*R,m[k++]=-A.bearingY*R,m[k++]=A.atlasWidth*R,m[k++]=A.atlasHeight*R,m[k++]=A.atlasX,m[k++]=A.atlasY,m[k++]=A.atlasWidth,m[k++]=A.atlasHeight,m[k++]=G,m[k++]=b.margin,m[k++]=En[b.position],m[k++]=T.totalWidth*R,m[k++]=b.size,m[k++]=T.verticalCenterOffset*R,m[k++]=T.totalHeight*R,m[k++]=b.labelAngle}},{key:"processLabel",value:function(_,b,g){return this.prepareLabelGlyphs(_,g),Be(f,"processLabel",this)([_,b,g])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var _=this.normalProgram.gl,b=this.atlasManager.getTextures();if(b.length!==0){var g=b[0];_.bindTexture(_.TEXTURE_2D,this.atlasTexture),_.texImage2D(_.TEXTURE_2D,0,_.RGBA,g.width,g.height,0,_.RGBA,_.UNSIGNED_BYTE,g.data),_.bindTexture(_.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(_,b){var g=b.gl,x=b.uniformLocations;g.uniformMatrix3fv(x.u_matrix,!1,_.matrix),g.uniform1f(x.u_sizeRatio,_.sizeRatio),g.uniform1f(x.u_correctionRatio,_.correctionRatio),g.uniform1f(x.u_cameraAngle,_.cameraAngle),g.uniform2f(x.u_resolution,_.width*_.pixelRatio,_.height*_.pixelRatio);var m=this.atlasManager.getTextures();m.length>0?g.uniform2f(x.u_atlasSize,m[0].width,m[0].height):g.uniform2f(x.u_atlasSize,1,1),g.activeTexture(g.TEXTURE0),g.bindTexture(g.TEXTURE_2D,this.atlasTexture),g.uniform1i(x.u_atlas,0),x.u_nodeDataTexture!==void 0&&g.uniform1i(x.u_nodeDataTexture,_.nodeDataTextureUnit),x.u_nodeDataTextureWidth!==void 0&&g.uniform1i(x.u_nodeDataTextureWidth,_.nodeDataTextureWidth),g.uniform1i(x.u_nodeFrameTexture,_.nodeFrameTextureUnit),g.uniform1i(x.u_nodeFrameTextureWidth,_.nodeFrameTextureWidth),g.uniform1f(x.u_gamma,this.gamma),g.uniform1f(x.u_sdfBuffer,this.sdfBuffer),g.uniform1f(x.u_pixelRatio,_.pixelRatio),g.uniform1f(x.u_zoomLabelSizeRatio,1/f.zoomToLabelSizeRatioFunction(_.zoomRatio)),g.uniform1f(x.u_labelPixelSnapping,_.labelPixelSnapping)}},{key:"renderProgram",value:function(_,b){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),Be(f,"renderProgram",this)([_,b])}},{key:"registerFont",value:function(_){var b=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",g=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:_,weight:b,style:g})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"measureLabel",value:function(_,b,g){var x=g||this.defaultFontKey;this.atlasManager.ensureGlyphs(_,x),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var m=0,p=0,y=0,T=$(_),E;try{for(T.s();!(E=T.n()).done;){var A=E.value,D=A.codePointAt(0);if(D!==void 0){var R=this.atlasManager.getGlyph(D,x);R&&(m+=R.advance,p=Math.max(p,R.bearingY),y=Math.max(y,R.atlasHeight-R.bearingY))}}}catch(k){T.e(k)}finally{T.f()}var G=b/this.atlasFontSize;return{width:m*G,height:b,textHeight:(p+y)*G}}},{key:"ensureGlyphsReady",value:function(_,b){var g=b||this.defaultFontKey,x=$(_),m;try{for(x.s();!(m=x.n()).done;){var p=m.value;this.atlasManager.ensureGlyphs(p,g)}}catch(y){x.e(y)}finally{x.f()}this.atlasManager.flush()}},{key:"kill",value:function(){var _=this.normalProgram.gl;this.atlasTexture&&(_.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),Be(f,"kill",this)([])}}])})(cs);return F(c,"labelMargin",l),F(c,"zoomToLabelSizeRatioFunction",u),new c(r,n,t)}var lc=`#version 300 es
precision highp float;

in float v_edgeDist;

// R32F target: only the .r channel is stored.
out vec4 fragColor;

void main() {
  fragColor = vec4(v_edgeDist, 0.0, 0.0, 0.0);
}
`;function uc(r,n,t){var e=Da(r),a=Pn(r).map(function(v){return"uniform ".concat(v.type," ").concat(v.name,";")}).join(`
`),i=Id(r,t),s=i.code,o=i.multiShape,l=dn(r,n),u=Object.keys(l.specs).map(function(v){return"float v_".concat(v,";")}).join(`
`),d=tn(l,{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments,f=`#version 300 es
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

`).concat(Tt,`
`).concat(Ht,`
`).concat(e,`
`).concat(s,`
`).concat(ss,`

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
`);return f}var hs=(function(){function r(n,t){be(this,r),F(this,"uniformLocations",{});var e=t.shapes,a=t.layers,i=t.shapeGlobalIds;if(e.length===0)throw new Error("NodeLabelFramePass: at least one shape must be provided");this.gl=n,this.shapeUniforms=Pn(e),this.hasAttributeData=Object.keys(dn(e,a).offsets).length>0,this.vertexShader=wa(n,uc(e,a,i)),this.fragmentShader=Aa(n,lc),this.program=Ra(n,[this.vertexShader,this.fragmentShader]);var s=["u_cameraAngle","u_nodeDataTexture","u_nodeDataTextureWidth","u_frameTextureWidth","u_frameTextureHeight","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"].concat(le(this.shapeUniforms.map(function(g){return g.name}))),o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;this.uniformLocations[u]=n.getUniformLocation(this.program,u)}}catch(g){o.e(g)}finally{o.f()}var d=r.FLOATS_PER_POINT*4;this.vao=n.createVertexArray(),this.buffer=n.createBuffer(),n.bindVertexArray(this.vao),n.bindBuffer(n.ARRAY_BUFFER,this.buffer);var c=$([["a_nodeIndex",0],["a_positionMode",4],["a_labelAngle",8]]),h;try{for(c.s();!(h=c.n()).done;){var f=ke(h.value,2),v=f[0],_=f[1],b=n.getAttribLocation(this.program,v);b>=0&&(n.enableVertexAttribArray(b),n.vertexAttribPointer(b,1,n.FLOAT,!1,d,_))}}catch(g){c.e(g)}finally{c.f()}n.bindVertexArray(null)}return ye(r,[{key:"run",value:function(t,e,a,i,s){if(e!==0){var o=this.gl;o.useProgram(this.program),o.bindVertexArray(this.vao),o.bindBuffer(o.ARRAY_BUFFER,this.buffer),o.bufferData(o.ARRAY_BUFFER,t.subarray(0,e*r.FLOATS_PER_POINT),o.DYNAMIC_DRAW);var l=this.uniformLocations;o.uniform1f(l.u_cameraAngle,i.cameraAngle),o.uniform1i(l.u_nodeDataTexture,i.nodeDataTextureUnit),o.uniform1i(l.u_nodeDataTextureWidth,i.nodeDataTextureWidth),o.uniform1f(l.u_frameTextureWidth,a.getTextureWidth()),o.uniform1f(l.u_frameTextureHeight,a.getTextureHeight()),this.hasAttributeData&&s&&(s.bind(kt),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,kt),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.shapeUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;La(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}a.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,e),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteBuffer(this.buffer),t.deleteVertexArray(this.vao)}}])})();F(hs,"FLOATS_PER_POINT",3);function dc(r,n,t,e,a){var i,s=e.label,o=s===void 0?{}:s,l=e.shapes;if(l.length===0)throw new Error("createNodeProgram: at least one shape must be provided in 'shapes'");var u={},d=[],c;l.forEach(function(E,A){var D=Ed(E);A===0&&(c=D),u[E.name]=A,d[A]=Qn(D)});var h=le(e.layers),f=bi({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:a}),v=sc(r,null,t,{label:o}),_=Kd(r,null,t,{shapes:l,layers:h,getAttributeTexture:function(){return T.getAttributeTexture()},label:o,shapeGlobalIds:l.length>1?d:void 0}),b=Jd(r,n,t,{label:o}),g=e.labelAttachments&&Object.keys(e.labelAttachments).length>0?Od(r,null,t,{label:o}):null,x=new hs(r,{shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0}),m=pr(l,h),p=at(m),y=(i=(function(E){function A(D,R,G){var k;be(this,A),k=Oe(this,A,[D,R,G]),F(k,"layerLifecycles",new Map),F(k,"layersNeedingRegeneration",new Set),F(k,"attrDescriptors",[]),k._pickingBuffer=R;var S=y.layerTextures.get(D);S||(S=new hr(D,p),y.layerTextures.set(D,S)),k.layerAttributeTexture=S;var N=y.textureRefCounts.get(D)||0;y.textureRefCounts.set(D,N+1),k.packedAttributeData=new Float32Array(p.floatsPerItem),h.forEach(function(I,w){if(I.lifecycle){var P={gl:D,renderer:{refresh:function(){return G.refresh()}},getUniformLocation:function(H){return D.getUniformLocation(k.normalProgram.program,H)},requestShaderRegeneration:function(){k.layersNeedingRegeneration.add(w)},requestRefresh:function(){G.refresh()}},L=I.lifecycle(P);k.layerLifecycles.set(w,L)}}),k.layerLifecycles.forEach(function(I){var w;(w=I.init)===null||w===void 0||w.call(I)});var z=new Map;return k.layerLifecycles.forEach(function(I,w){I.getAttributeData&&z.set(w,I)}),k.attrDescriptors=fr(m,p,z),k}return Ue(A,E),ye(A,[{key:"getDefinition",value:function(){var R=WebGL2RenderingContext,G=R.FLOAT,k=R.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:f.vertexShader,FRAGMENT_SHADER_SOURCE:f.fragmentShader,METHOD:k,UNIFORMS:f.uniforms,ATTRIBUTES:f.attributes,CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:G}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"maybeRegenerateShaders",value:function(){var R=this;if(this.layersNeedingRegeneration.size!==0){h=h.map(function(w,P){if(R.layersNeedingRegeneration.has(P)){var L=R.layerLifecycles.get(P);if(L!=null&&L.regenerate){var M=L.regenerate();return Z(Z({},M),{},{lifecycle:w.lifecycle})}}return w}),this.layersNeedingRegeneration.clear(),f=bi({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:this.renderer.getSetting("antialiasNodes")});var G=this.normalProgram.gl,k=this.normalProgram,S=k.program,N=k.buffer,z=k.vertexShader,I=k.fragmentShader;G.deleteProgram(S),G.deleteBuffer(N),G.deleteShader(z),G.deleteShader(I),this.normalProgram=this.getProgramInfo("normal",G,f.vertexShader,f.fragmentShader,this._pickingBuffer)}}},{key:"getAttributeTexture",value:function(){return this.layerAttributeTexture}},{key:"uploadLayerTexture",value:function(){this.layerAttributeTexture.upload()}},{key:"process",value:function(R,G,k,S){var N=G*this.STRIDE;if(k.visibility==="hidden"){for(var z=N+this.STRIDE;N<z;N++)this.floats[N]=0;this.floats[G*this.STRIDE]=us;return}this.processVisibleItem(rr(R),N,k,S)}},{key:"processVisibleItem",value:function(R,G,k,S){var N,z=this.floats,I=this.ints;if(z[G++]=S,I[G++]=R,z[G++]=(N=k.opacity)!==null&&N!==void 0?N:1,p.floatsPerItem!==0){var w=this.packedAttributeData;gr(this.attrDescriptors,k,w,k.color,this.layerLifecycles,0),this.layerAttributeTexture.updateAllAttributesAtRow(S,w)}}},{key:"setUniforms",value:function(R,G){var k=this,S=G.gl,N=G.uniformLocations;N.u_matrix&&S.uniformMatrix3fv(N.u_matrix,!1,R.matrix),N.u_sizeRatio&&S.uniform1f(N.u_sizeRatio,R.sizeRatio),N.u_correctionRatio&&S.uniform1f(N.u_correctionRatio,R.correctionRatio),N.u_pickingPadding&&S.uniform1f(N.u_pickingPadding,R.nodePickingPadding),N.u_cameraAngle&&S.uniform1f(N.u_cameraAngle,R.cameraAngle),N.u_nodeDataTexture&&S.uniform1i(N.u_nodeDataTexture,R.nodeDataTextureUnit),N.u_nodeDataTextureWidth&&S.uniform1i(N.u_nodeDataTextureWidth,R.nodeDataTextureWidth),N.u_layerAttributeTexture&&(this.layerAttributeTexture.bind(kt),S.uniform1i(N.u_layerAttributeTexture,kt)),N.u_layerAttributeTextureWidth&&S.uniform1i(N.u_layerAttributeTextureWidth,this.layerAttributeTexture.getTextureWidth()),N.u_layerAttributeTexelsPerNode&&S.uniform1i(N.u_layerAttributeTexelsPerNode,this.layerAttributeTexture.getTexelsPerItem()),l.forEach(function(z){z.uniforms.forEach(function(I){k.setTypedUniform(I,G)})}),h.forEach(function(z){z.uniforms.forEach(function(I){k.setTypedUniform(I,G)})})}},{key:"render",value:function(R,G,k){this.maybeRegenerateShaders(),Be(A,"render",this)([R,G,k])}},{key:"renderProgram",value:function(R,G){var k=G.gl,S=G.program;k.useProgram(S),G===this.normalProgram&&this.layerLifecycles.forEach(function(N){var z;(z=N.beforeRender)===null||z===void 0||z.call(N)}),Be(A,"renderProgram",this)([R,G])}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(k){var S;(S=k.kill)===null||S===void 0||S.call(k)}),this.layerLifecycles.clear();var R=this.normalProgram.gl,G=(y.textureRefCounts.get(R)||1)-1;G<=0?(this.layerAttributeTexture.kill(),y.layerTextures.delete(R),y.textureRefCounts.delete(R)):y.textureRefCounts.set(R,G),Be(A,"kill",this)([])}}])})(Pt),F(i,"layerTextures",new WeakMap),F(i,"textureRefCounts",new WeakMap),i),T=new y(r,null,t);return{nodeProgram:T,labelProgram:v,backdropProgram:_,labelBackgroundProgram:b,attachmentProgram:g,framePass:x,shapeSlug:c,shapeNameToIndex:l.length>1?u:void 0,shapeGlobalIds:l.length>1?d:void 0}}var Lt=6;function In(r){var n=r.offsets,t=r.specs,e=r.floatsPerItem,a=Object.keys(n);if(a.length===0||e===0)return{uniformDeclarations:"",uniformNames:[],vertexVaryingDeclarations:"",fragmentVaryingDeclarations:"",fetchCode:"",varyingAssignments:""};var i=`
uniform sampler2D u_edgeAttributeTexture;
uniform int u_edgeAttributeTextureWidth;
uniform int u_edgeAttributeTexelsPerEdge;`,s=["u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"],o=a.map(function(f){var v=t[f].size===1?"float":"vec".concat(t[f].size);return"".concat(v," v_").concat(f,";")}),l=o.map(function(f){return"out ".concat(f)}).join(`
`),u=o.map(function(f){return"in ".concat(f)}).join(`
`),d=tn(r,{varPrefix:"attr",baseTexelExpr:"edgeIdx * u_edgeAttributeTexelsPerEdge",textureWidthUniform:"u_edgeAttributeTextureWidth",textureSamplerUniform:"u_edgeAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments;return{uniformDeclarations:i,uniformNames:s,vertexVaryingDeclarations:l,fragmentVaryingDeclarations:u,fetchCode:c,varyingAssignments:h}}function cc(r){return`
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
`)}function hc(r){return`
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
`)}function fs(r){return`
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
`)}function fc(r){return`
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
`)}function gc(r){return`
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
`)}function pc(r){return`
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
`)}function vc(r){return`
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
`)}function On(r,n){var t=new RegExp("\\b(float|vec[234]|void|int|bool)\\s+".concat(n,"\\s*\\("));return t.test(r)}function gs(r,n){var t=[];return On(n,"path_".concat(r,"_length"))||t.push(fc(r)),On(n,"path_".concat(r,"_closest_t"))||t.push(gc(r)),On(n,"path_".concat(r,"_distance"))||t.push(pc(r)),On(n,"path_".concat(r,"_t_at_distance"))||t.push(vc(r)),t.length>0?`
// ============================================================================
// Auto-generated fallback functions (path only provided position)
// ============================================================================
`.concat(t.join(`
`)):""}function ps(r){var n,t,e,a=r.paths,i=r.layers,s=(n=r.extremities)!==null&&n!==void 0?n:[];if(a.length===0)throw new Error("At least one path is required in 'paths'");if(i.length===0)throw new Error("At least one layer is required in 'layers'");var o=(t=r.defaultHead)!==null&&t!==void 0?t:"none",l=(e=r.defaultTail)!==null&&e!==void 0?e:"none";return{paths:a,extremities:s,layers:i,path:a[0],layer:i[0],defaultHead:o,defaultTail:l}}var vs=WebGL2RenderingContext,An=vs.FLOAT,_i=vs.UNSIGNED_BYTE;function mc(r,n,t){var e=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"]),a=new Set(e);return r.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),n.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),t.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),Array.from(a)}function Ia(r){var n=new Set,t=[],e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;n.has(i.name)||(n.add(i.name),t.push("// Path: ".concat(i.name)),t.push(i.glsl),t.push(fs(i.name)),t.push(gs(i.name,i.glsl)))}}catch(s){e.e(s)}finally{e.f()}return t.join(`

`)}function bc(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push("// Extremity: ".concat(a.name)),n.push(a.glsl)}}catch(i){t.e(i)}finally{t.f()}return n.join(`

`)}var yc=[{queryName:"queryPathPosition",pathFunc:"position",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathTangent",pathFunc:"tangent",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathNormal",pathFunc:"normal",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathLength",pathFunc:"length",returnType:"float",params:"vec2 source, vec2 target",args:"source, target"},{queryName:"queryPathClosestT",pathFunc:"closest_t",returnType:"float",params:"vec2 p, vec2 source, vec2 target",args:"p, source, target"}];function xc(r,n){var t=n.queryName,e=n.pathFunc,a=n.returnType,i=n.params,s=n.args;if(r.length===1)return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
}`);var o=r.map(function(l,u){return"    case ".concat(u,": return path_").concat(l.name,"_").concat(e,"(").concat(s,");")}).join(`
`);return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  switch (pathId) {
`).concat(o,`
    default: return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
  }
}`)}function Fa(r){return yc.map(function(n){return xc(r,n)}).join(`

`)}function _c(r){if(r.length===1)return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  return extremity_`.concat(r[0].name,`(uv, lengthRatio, widthRatio);
}`);var n=r.map(function(t,e){return"    case ".concat(e,": return extremity_").concat(t.name,"(uv, lengthRatio, widthRatio);")}).join(`
`);return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  switch (extremityId) {
`.concat(n,`
    default: return extremity_`).concat(r[0].name,`(uv, lengthRatio, widthRatio);
  }
}`)}function Tc(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push(cc(a.name)),n.push(hc(a.name))}}catch(o){t.e(o)}finally{t.f()}if(r.length===1)n.push(`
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

`)}function Sc(r,n,t,e,a){var i=at([].concat(le(r),le(t))),s=In(i),o=dn(e,a),l=Object.keys(o.offsets),u=function(E){var A=o.specs[E].size;return A===1?"float":"vec".concat(A)},d=l.map(function(T){return"".concat(u(T)," v_source_").concat(T,`;
`).concat(u(T)," v_target_").concat(T,";")}).join(`
`),c=tn(o,{varPrefix:"srcNodeAttr",baseTexelExpr:"srcIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_source_"}),h=tn(o,{varPrefix:"tgtNodeAttr",baseTexelExpr:"tgtIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_target_"}),f=l.map(function(T){return"".concat(u(T)," g_").concat(T,";")}).join(`
`),v=l.map(function(T){return"  g_".concat(T," = v_source_").concat(T,";")}).join(`
`),_=l.map(function(T){return"  g_".concat(T," = v_target_").concat(T,";")}).join(`
`),b=new Set,g=[],x=function(E){b.has(E.name)||(b.add(E.name),g.push("uniform ".concat(E.type," ").concat(E.name,";")))};r.forEach(function(T){return T.uniforms.forEach(x)}),n.forEach(function(T){return T.uniforms.forEach(x)});var m=n.map(function(T){return Ge(T.widthFactor)}).join(", "),p=Math.max.apply(Math,le(r.map(function(T){return T.minBodyLengthRatio||0}))),y=`#version 300 es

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
`).concat(g.join(`
`),`

// Path attribute varyings — assigned so path functions can read them as globals
`).concat(s.vertexVaryingDeclarations,`

// Node size varyings — read by path functions like loop
out float v_sourceNodeSize;
out float v_targetNodeSize;

// Node shape attributes per endpoint, and the ones querySDF reads
`).concat(d,`
`).concat(f,`

// Scattered output written to the edge-frame texel: [tStart, tEnd, straightenFactor, pathLength]
out vec4 v_clamp;

// Extremity width factor array (needed for extremityScale computation)
const float EXTREMITY_WIDTH_FACTORS[`).concat(n.length,"] = float[](").concat(m,`);

// Node-data fetch helpers (geometry texel + rotation-flags texel)
`).concat(Tt,`
`).concat(Ht,`

// Shape SDFs for node boundary clamping
`).concat(wd(),`
`).concat(Ad(new Set(l)),`

// Path functions
`).concat(Ia(r),`
`).concat(Fa(r),`
`).concat(Tc(r),`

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
  float minBodyLengthRatio = `).concat(Ge(p),`;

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
`);return y}var Un=0,Ti=1,jn=2;function Ec(r,n,t){var e=[];t&&(e.push([Un,0,-1],[Un,0,1]),e.push([Un,1,-1],[Un,1,1]));for(var a=0;a<=r;a++){var i=a/r;e.push([Ti,i,-1],[Ti,i,1])}return n&&(e.push([jn,0,-1],[jn,0,1]),e.push([jn,1,-1],[jn,1,1])),{data:e,attributes:[{name:"a_zone",size:1,type:An},{name:"a_zoneT",size:1,type:An},{name:"a_side",size:1,type:An}],verticesPerEdge:e.length}}function wc(r,n,t,e){var a=at([].concat(le(r),le(t))),i=In(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture"]),o=new Set,l=[],u=function(g){!s.has(g.name)&&!o.has(g.name)&&(o.add(g.name),l.push("uniform ".concat(g.type," ").concat(g.name,";")))};r.forEach(function(b){return b.uniforms.forEach(u)}),n.forEach(function(b){return b.uniforms.forEach(u)}),t.forEach(function(b){return b.uniforms.forEach(u)});var d=e.map(function(b){var g=b.size===1?"float":"vec".concat(b.size);return"in ".concat(g," ").concat(b.name,";")}).join(`
`),c=n.map(function(b){return Ge(b.widthFactor)}).join(", "),h=Math.max.apply(Math,le(r.map(function(b){return b.minBodyLengthRatio||0}))),f=t.some(function(b){return b.needsNodeColors}),v=r.some(function(b){return b.needsNodeSize}),_=`#version 300 es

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
`).concat(f?`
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
`).concat(Ia(r),`

// Path selector functions
`).concat(Fa(r),`

// Node-data fetch helper (geometry texel of the two-texel node stride)
`).concat(Tt,`
`).concat(f?Pd:"",`
// Per-edge clamp from the frame-pass (tStart, tEnd, straightenFactor, pathLength)
`).concat(un,`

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
`).concat(f?`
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
  float minBodyLengthRatio = `).concat(Ge(h),`;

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
`);return _}function Ac(r,n,t,e){var a=at([].concat(le(r),le(t))),i=In(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding"]),o=new Set,l=[],u=function(x){!s.has(x.name)&&!o.has(x.name)&&(o.add(x.name),l.push("uniform ".concat(x.type," ").concat(x.name,";")))};r.forEach(function(g){return g.uniforms.forEach(u)}),n.forEach(function(g){return g.uniforms.forEach(u)}),t.forEach(function(g){return g.uniforms.forEach(u)});var d=n.map(function(g){var x;return Ge((x=g.baseRatio)!==null&&x!==void 0?x:.5)}).join(", "),c=function(x){var m,p;return n.length>1?"EXTREMITY_BASE_RATIOS[".concat(x,"]"):Ge((m=(p=n[0])===null||p===void 0?void 0:p.baseRatio)!==null&&m!==void 0?m:.5)},h=n.some(function(g){return Ct(g.length)?!0:g.length>0}),f=t.some(function(g){return g.needsNodeColors}),v=r.some(function(g){return g.needsNodeSize}),_=t.map(function(g,x){return"  // Layer ".concat(x+1,": ").concat(g.name,`
  color = blendOver(color, layer_`).concat(g.name,"(context));")}).join(`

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
`).concat(f?`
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
`).concat(Ia(r),`

// Path selector functions
`).concat(Fa(r),`

// All extremity functions
`).concat(bc(n),`

// Extremity SDF selector (shared pool for head/tail)
`).concat(_c(n),`

// Layer functions
`).concat(t.map(function(g){return g.glsl}).join(`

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
`).concat(r.every(function(g){return g.linearParameterization})?`  // All paths have linear parameterization: t maps directly to arc distance
  context.distanceFromSource = pathTNorm * visibleLength;
  context.distanceToTarget = (1.0 - pathTNorm) * visibleLength;`:r.every(function(g){return!g.linearParameterization})?`  // No paths have linear parameterization: use numerical integration
  context.distanceFromSource = computeArcLengthMulti(v_pathId, v_tStart, pathT, v_source, v_target, 16);
  context.distanceToTarget = computeArcLengthMulti(v_pathId, pathT, v_tEnd, v_source, v_target, 16);`:`  // Mixed parameterization: use analytical for linear paths, numerical for others
  if (`.concat(r.filter(function(g){return g.linearParameterization}).map(function(g){return"v_pathId == ".concat(r.indexOf(g))}).join(" || "),`) {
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
`);return b}function Rc(r,n,t){var e=Ct(n.length)?!0:n.length>0,a=Ct(t.length)?!0:t.length>0;if(r.generateConstantData){var i=r.generateConstantData();return{data:i.data,attributes:i.attributes,verticesPerEdge:i.verticesPerEdge}}return Ec(r.segments,e,a)}function Si(r){var n,t=ps(r),e=t.paths,a=t.extremities,i=t.layers,s=(n=r.antialias)!==null&&n!==void 0?n:!0,o=new Map,l=new Map,u=new Map,d=$(e),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,f=$(a),v;try{for(f.s();!(v=f.n()).done;){var _=v.value,b=$(a),g;try{for(b.s();!(g=b.n()).done;){var x=g.value,m="".concat(h.name,":").concat(_.name,":").concat(x.name),p=Rc(h,_,x);o.set(m,p.verticesPerEdge),l.set(m,p.data);var y=$(p.attributes),T;try{for(y.s();!(T=y.n()).done;){var E=T.value;u.has(E.name)||u.set(E.name,E)}}catch(V){y.e(V)}finally{y.f()}}}catch(V){b.e(V)}finally{b.f()}}}catch(V){f.e(V)}finally{f.f()}}}catch(V){d.e(V)}finally{d.f()}var A=Array.from(u.values()),D={};A.forEach(function(V,ee){D[V.name]=ee});var R=0,G="",k=$(o),S;try{for(k.s();!(S=k.n()).done;){var N=ke(S.value,2),z=N[0],I=N[1];I>R&&(R=I,G=z)}}catch(V){k.e(V)}finally{k.f()}var w=l.get(G)||[],P=G.split(":"),L=ke(P,1),M=L[0],H=e.find(function(V){return V.name===M}),j=[];H!=null&&H.generateConstantData?j=H.generateConstantData().attributes:j=[{name:"a_zone"},{name:"a_zoneT"},{name:"a_side"}];var O=w.map(function(V){var ee=new Array(A.length).fill(0);return j.forEach(function(ce,fe){var pe=D[ce.name];pe!==void 0&&fe<V.length&&(ee[pe]=V[fe])}),ee});return{vertexShader:wc(e,a,i,A),fragmentShader:Ac(e,a,i,s),uniforms:mc(e,a,i),attributes:Dc(),verticesPerEdge:R,constantData:O,constantAttributes:A,vertexCountsPerCombination:o,constantDataPerCombination:l}}function Dc(r,n,t){return[{name:"a_edgeIndex",size:1,type:An},{name:"a_color",size:4,type:_i,normalized:!0},{name:"a_id",size:4,type:_i,normalized:!0},{name:"a_opacity",size:1,type:An}]}var Cc=`#version 300 es
precision highp float;

in vec4 v_clamp;

// RGBA32F target: stores (tStart, tEnd, straightenFactor, pathLength).
out vec4 fragColor;

void main() {
  fragColor = v_clamp;
}
`,kc=(function(){function r(n,t){be(this,r),F(this,"uniformLocations",{});var e=t.paths,a=t.extremities,i=t.layers,s=t.nodeShapes,o=t.nodeLayers;this.gl=n,this.hasAttributeData=at([].concat(le(e),le(i))).floatsPerItem>0,this.hasNodeAttributeData=Object.keys(dn(s,o).offsets).length>0,this.vertexShader=wa(n,Sc(e,a,i,s,o)),this.fragmentShader=Aa(n,Cc),this.program=Ra(n,[this.vertexShader,this.fragmentShader]);var l=new Set;this.customUniforms=[];for(var u=0,d=[].concat(le(e),le(a));u<d.length;u++){var c=d[u],h=$(c.uniforms),f;try{for(h.s();!(f=h.n()).done;){var v=f.value;l.has(v.name)||(l.add(v.name),this.customUniforms.push(v))}}catch(m){h.e(m)}finally{h.f()}}var _=["u_sizeRatio","u_correctionRatio","u_cameraAngle","u_minEdgeThickness","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode","u_frameTextureWidth","u_frameTextureHeight"].concat(le(this.customUniforms.map(function(m){return m.name}))),b=$(_),g;try{for(b.s();!(g=b.n()).done;){var x=g.value;this.uniformLocations[x]=n.getUniformLocation(this.program,x)}}catch(m){b.e(m)}finally{b.f()}this.vao=n.createVertexArray()}return ye(r,[{key:"run",value:function(t,e,a,i,s){if(a!==0){var o=this.gl,l=this.uniformLocations;o.useProgram(this.program),o.bindVertexArray(this.vao),l.u_sizeRatio&&o.uniform1f(l.u_sizeRatio,t.sizeRatio),l.u_correctionRatio&&o.uniform1f(l.u_correctionRatio,t.correctionRatio),l.u_cameraAngle&&o.uniform1f(l.u_cameraAngle,t.cameraAngle),l.u_minEdgeThickness&&o.uniform1f(l.u_minEdgeThickness,t.minEdgeThickness),l.u_nodeDataTexture&&o.uniform1i(l.u_nodeDataTexture,t.nodeDataTextureUnit),l.u_nodeDataTextureWidth&&o.uniform1i(l.u_nodeDataTextureWidth,t.nodeDataTextureWidth),l.u_edgeDataTexture&&o.uniform1i(l.u_edgeDataTexture,t.edgeDataTextureUnit),l.u_edgeDataTextureWidth&&o.uniform1i(l.u_edgeDataTextureWidth,t.edgeDataTextureWidth),l.u_frameTextureWidth&&o.uniform1f(l.u_frameTextureWidth,e.getTextureWidth()),l.u_frameTextureHeight&&o.uniform1f(l.u_frameTextureHeight,e.getTextureHeight()),this.hasAttributeData&&i&&(i.bind(Lt),l.u_edgeAttributeTexture&&o.uniform1i(l.u_edgeAttributeTexture,Lt),l.u_edgeAttributeTextureWidth&&o.uniform1i(l.u_edgeAttributeTextureWidth,i.getTextureWidth()),l.u_edgeAttributeTexelsPerEdge&&o.uniform1i(l.u_edgeAttributeTexelsPerEdge,i.getTexelsPerItem())),this.hasNodeAttributeData&&s&&(s.bind(kt),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,kt),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.customUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;La(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}e.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,a),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteVertexArray(this.vao)}}])})();function yn(r,n,t,e,a,i){if(r.length===1)return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
}`);var s=r.map(function(o,l){return"    case ".concat(l,": return path_").concat(o.name,"_").concat(t,"(").concat(i,");")}).join(`
`);return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  switch (pathId) {
`).concat(s,`
    default: return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
  }
}`)}var Lc=`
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
`;function Pc(r,n){var t=Ge(r),e=Ge(n);return`
float computeEdgeLabelAlpha(float bodyLength, float textWidthWebGL) {
  float ratio = textWidthWebGL > 0.0001 ? min(bodyLength / textWidthWebGL, 1.0) : 1.0;
  if (ratio < `.concat(t,`) return 0.0;
  if (ratio < `).concat(e,") return (ratio - ").concat(t,") / (").concat(e," - ").concat(t,`);
  return 1.0;
}
`)}var Ic=`
float computeEdgeLabelScreenDir(int pathId, float t, vec2 source, vec2 target, mat3 matrix) {
  vec2 tangent = queryPathTangent(pathId, t, source, target);
  return (matrix * vec3(tangent, 0.0)).x < 0.0 ? -1.0 : 1.0;
}
`,Fc=`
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
`;function ms(r){var n=r.paths,t=r.minVisibilityThreshold,e=r.fullVisibilityThreshold,a=n.some(function(o){return o.hasSharpCorners}),i=n.map(function(o){return"// --- Path: ".concat(o.name,` ---
`).concat(o.glsl,`

// Tangent/normal functions: analytical if provided, otherwise numerical
`).concat(o.analyticalTangentGlsl||fs(o.name),`

// Auto-generated fallbacks for any missing path functions
`).concat(gs(o.name,o.glsl),`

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

`.concat(Tt,`
`).concat(un,`

// ============================================================================
// Path Functions (one block per path)
// ============================================================================

`).concat(i,`

// ============================================================================
// Path Query Selectors (dispatch by pathId)
// ============================================================================

`).concat(yn(n,"queryPathPosition","position","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(yn(n,"queryPathTangent","tangent","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(yn(n,"queryPathNormal","normal","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(yn(n,"queryPathLength","length","float","vec2 source, vec2 target","source, target"),`

`).concat(yn(n,"queryPathTAtDistance","t_at_distance","float","float dist, vec2 source, vec2 target","dist, source, target"),`

`).concat(s,`

// ============================================================================
// Shared helpers (body bounds, alpha ramp, screen direction, perpendicular offset)
// ============================================================================

`).concat(Lc,`
`).concat(Pc(t,e),`
`).concat(Ic,`
`).concat(Fc,`
`)}var Nc=mt.fontSize,Gc=new Map,bs=24,Ei=(bs+1)*2;function zc(r){var n=r.paths,t=r.fontSizeMode,e=r.headLengthRatio,a=r.tailLengthRatio,i=r.minVisibilityThreshold,s=r.fullVisibilityThreshold,o=r.keepUpright,l=t==="scaled",u=ln(),d=at([].concat(le(n),[u])),c=In(d),h=`#version 300 es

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

const float ATLAS_FONT_SIZE = `).concat(Ge(Nc),`;
const float HEAD_RATIO = `).concat(Ge(e),`;
const float TAIL_RATIO = `).concat(Ge(a),`;
const int RIBBON_SEGMENTS = `).concat(bs,`;

// Path attribute varyings (declared as plain locals since this shader has no FS inputs for them)
`).concat(c.vertexVaryingDeclarations.replace(/out /g,""),`

// Node size variables used by some path functions (self-loops, etc.)
float v_sourceNodeSize;
float v_targetNodeSize;

// Shared preamble: shape SDFs, path functions + selectors, clamp, helpers.
`).concat(ms({paths:n,minVisibilityThreshold:i,fullVisibilityThreshold:s}),`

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
`);return h}var Mc=`#version 300 es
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
`;function Wc(r,n,t,e){var a=e.shaderConfig,i=a.paths,s=a.fontSizeMode;if(i.length===0)throw new Error("createEdgeLabelBackgroundProgram: shaderConfig must declare at least one path");var o=ln(),l=at([].concat(le(i),[o])),u=fr([].concat(le(i),[o]),l),d=zc(a),c=(function(h){function f(v,_,b){var g;return be(this,f),g=Oe(this,f,[v,_,b]),F(g,"totalCount",0),F(g,"bufferCapacity",0),F(g,"edgeAttributeTexture",null),g.edgeAttributeTexture=new hr(v,l),g.packedAttributeData=new Float32Array(l.floatsPerItem),g}return Ue(f,h),ye(f,[{key:"getDefinition",value:function(){for(var _=WebGL2RenderingContext,b=_.FLOAT,g=_.UNSIGNED_BYTE,x=_.TRIANGLE_STRIP,m=[],p=0;p<Ei;p++)m.push([p]);var y=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_resolution","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth"];return s==="scaled"&&y.push("u_zoomSizeRatio"),l.floatsPerItem>0&&y.push("u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"),{VERTICES:Ei,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:Mc,METHOD:x,UNIFORMS:y,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:b},{name:"a_edgeAttrIndex",size:1,type:b},{name:"a_baseFontSize",size:1,type:b},{name:"a_totalTextWidth",size:1,type:b},{name:"a_positionMode",size:1,type:b},{name:"a_margin",size:1,type:b},{name:"a_padding",size:1,type:b},{name:"a_color",size:4,type:g,normalized:!0},{name:"a_id",size:4,type:g,normalized:!0}],CONSTANT_ATTRIBUTES:[{name:"a_vertexIndex",size:1,type:b}],CONSTANT_DATA:m}}},{key:"processEdgeLabelBackground",value:function(_,b,g){var x=0;if(this.edgeAttributeTexture&&l.floatsPerItem>0){x=this.edgeAttributeTexture.allocate(b);var m=this.packedAttributeData;gr(u,g.edgeAttributes,m,"",Gc,0),this.edgeAttributeTexture.updateAllAttributes(b,m)}var p=this.floats,y=this.ints,T=_*this.STRIDE;p[T++]=g.edgeIndex,p[T++]=x,p[T++]=g.baseFontSize,p[T++]=g.totalTextWidth,p[T++]=g.positionMode,p[T++]=g.margin,p[T++]=g.padding,p[T++]=g.color,y[T++]=g.id}},{key:"setUniforms",value:function(_,b){var g=b.gl,x=b.uniformLocations;if(g.uniformMatrix3fv(x.u_matrix,!1,_.matrix),g.uniform1f(x.u_sizeRatio,_.sizeRatio),g.uniform1f(x.u_correctionRatio,_.correctionRatio),g.uniform1f(x.u_pixelRatio,_.pixelRatio),g.uniform1f(x.u_cameraAngle,_.cameraAngle),g.uniform2f(x.u_resolution,_.width,_.height),x.u_nodeDataTexture!==void 0&&g.uniform1i(x.u_nodeDataTexture,_.nodeDataTextureUnit),x.u_nodeDataTextureWidth!==void 0&&g.uniform1i(x.u_nodeDataTextureWidth,_.nodeDataTextureWidth),x.u_edgeDataTexture!==void 0&&g.uniform1i(x.u_edgeDataTexture,_.edgeDataTextureUnit),x.u_edgeDataTextureWidth!==void 0&&g.uniform1i(x.u_edgeDataTextureWidth,_.edgeDataTextureWidth),x.u_edgeFrameTexture!==void 0&&g.uniform1i(x.u_edgeFrameTexture,_.edgeFrameTextureUnit),x.u_edgeFrameTextureWidth!==void 0&&g.uniform1i(x.u_edgeFrameTextureWidth,_.edgeFrameTextureWidth),s==="scaled"&&x.u_zoomSizeRatio!==void 0){var m=this.renderer.getSetting("zoomToSizeRatioFunction");g.uniform1f(x.u_zoomSizeRatio,1/m(_.zoomRatio))}this.edgeAttributeTexture&&l.floatsPerItem>0&&x.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(Lt),g.uniform1i(x.u_edgeAttributeTexture,Lt),g.uniform1i(x.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),g.uniform1i(x.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()))}},{key:"renderProgram",value:function(_,b){this.edgeAttributeTexture&&l.floatsPerItem>0&&this.edgeAttributeTexture.upload(),Be(f,"renderProgram",this)([_,b])}},{key:"kill",value:function(){this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),Be(f,"kill",this)([])}},{key:"drawWebGL",value:function(_,b){var g=b.gl;this.totalCount!==0&&g.drawArraysInstanced(g.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(_){this.totalCount=_,_>this.bufferCapacity&&(this.bufferCapacity=Math.max(_,Math.ceil(this.bufferCapacity*1.5)||10),Be(f,"reallocate",this)([this.bufferCapacity]))}}])})(Pt);return new c(r,n,t)}function ys(r){var n,t,e,a,i,s;return{paths:r.paths,headLengthRatio:(n=r.headLengthRatio)!==null&&n!==void 0?n:0,tailLengthRatio:(t=r.tailLengthRatio)!==null&&t!==void 0?t:0,fontSizeMode:(e=r.fontSizeMode)!==null&&e!==void 0?e:"fixed",minVisibilityThreshold:(a=r.minVisibilityThreshold)!==null&&a!==void 0?a:.7,fullVisibilityThreshold:(i=r.fullVisibilityThreshold)!==null&&i!==void 0?i:.8,keepUpright:(s=r.keepUpright)!==null&&s!==void 0?s:!0}}var Bc=mt.fontSize,Oc=17/64;function Uc(r){var n=r.paths,t=r.hasBorder,e=t===void 0?!1:t,a=r.fontSizeMode,i=a===void 0?"fixed":a,s=r.minVisibilityThreshold,o=s===void 0?.5:s,l=r.fullVisibilityThreshold,u=l===void 0?.6:l,d=r.keepUpright,c=d===void 0?!0:d,h=i==="scaled",f=n.some(function(x){return x.hasSharpCorners}),v=ln(),_=at([].concat(le(n),[v])),b=In(_),g=`#version 300 es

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
const float ATLAS_FONT_SIZE = `).concat(Ge(Bc),`;  // Base font size used in SDF atlas
const float VERTICAL_CENTER_RATIO = `).concat(Ge(Oc),`;  // Baseline to visual center ratio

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
`).concat(ms({paths:n,minVisibilityThreshold:o,fullVisibilityThreshold:u}),`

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

    `).concat(f?`// -----------------------------------------------------------------------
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

      `).concat(f?`// Track which concave corners we've crossed to add skip distance
      bool crossedCorner1 = false;
      bool crossedCorner2 = false;
      float effectiveTargetDist = targetOffsetDist;`:"",`

      const int STEPS = 32;
      for (int i = 1; i <= STEPS; i++) {
        // Step along centerline t, from center toward target
        float stepT = centerT + searchDir * float(i) * abs(tSearchEnd - centerT) / float(STEPS);

        `).concat(f?`// Check for concave corner crossings and add skip distance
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

        `).concat(f?`if (accumDist + segDist >= effectiveTargetDist) {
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
`);return g}function jc(){var r=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},n=r.hasBorder,t=n===void 0?!1:n,e=`#version 300 es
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
`);return e}function Hc(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"fixed",e=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_sdfBufferPixels","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"];t==="scaled"&&e.push("u_zoomSizeRatio"),n&&e.push("u_borderWidth");var a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.uniforms),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;e.includes(u.name)||e.push(u.name)}}catch(d){o.e(d)}finally{o.f()}}}catch(d){a.e(d)}finally{a.f()}return e}function $c(r){var n=r.hasBorder,t=n===void 0?!1:n,e=r.fontSizeMode,a=e===void 0?"fixed":e;return{vertexShader:Uc(r),fragmentShader:jc({hasBorder:t}),uniforms:Hc(r.paths,t,a)}}var Vc=new Map;function qc(r){switch(r){case"over":return 0;case"above":return 1;case"below":return 2;case"auto":return 3;default:return 0}}function Xc(r,n,t,e){var a=e.color,i=e.margin,s=e.textBorder,o=ys(e),l=o.paths,u=o.fontSizeMode,d=o.minVisibilityThreshold,c=o.fullVisibilityThreshold,h=o.keepUpright,f=!!s,v=$c({paths:l,hasBorder:f,fontSizeMode:u,minVisibilityThreshold:d,fullVisibilityThreshold:c,keepUpright:h}),_=(function(b){function g(x,m,p){var y;be(this,g),y=Oe(this,g,[x,m,p]),F(y,"atlasTexture",null),F(y,"atlasNeedsUpdate",!1),F(y,"refreshTimeout",null),F(y,"labelGlyphCache",new Map),F(y,"edgeAttributeTexture",null);var T=ln();if(y.attributeLayout=at([].concat(le(l),[T])),y.attrDescriptors=fr([].concat(le(l),[T]),y.attributeLayout),y.edgeAttributeTexture=new hr(x,y.attributeLayout),y.packedAttributeData=new Float32Array(y.attributeLayout.floatsPerItem),y.atlasManager=new nn,y.gamma=.025,y.sdfBuffer=mt.cutoff,y.atlasTexture=x.createTexture(),!y.atlasTexture)throw new Error("EdgeLabelProgram: failed to create atlas texture");x.bindTexture(x.TEXTURE_2D,y.atlasTexture),x.texParameteri(x.TEXTURE_2D,x.TEXTURE_WRAP_S,x.CLAMP_TO_EDGE),x.texParameteri(x.TEXTURE_2D,x.TEXTURE_WRAP_T,x.CLAMP_TO_EDGE),x.texParameteri(x.TEXTURE_2D,x.TEXTURE_MIN_FILTER,x.LINEAR),x.texParameteri(x.TEXTURE_2D,x.TEXTURE_MAG_FILTER,x.LINEAR),x.bindTexture(x.TEXTURE_2D,null),y.atlasManager.on(nn.ATLAS_UPDATED_EVENT,function(){y.atlasNeedsUpdate=!0,y.refreshTimeout!==null&&clearTimeout(y.refreshTimeout),y.refreshTimeout=setTimeout(function(){y.refreshTimeout=null,y.renderer.refresh()},0)});var E={family:"sans-serif",weight:"normal",style:"normal"};return y.defaultFontKey=y.atlasManager.registerFont(E),y}return Ue(g,b),ye(g,[{key:"getDefinition",value:function(){var m=WebGL2RenderingContext,p=m.FLOAT,y=m.UNSIGNED_BYTE,T=m.TRIANGLE_STRIP,E=new Set,A=[],D=$(l),R;try{for(D.s();!(R=D.n()).done;){var G=R.value,k=$(G.attributes),S;try{for(k.s();!(S=k.n()).done;){var N=S.value,z=N.name.startsWith("a_")?N.name:"a_".concat(N.name);E.has(z)||(E.add(z),A.push({name:z,size:N.size,type:N.type}))}}catch(I){k.e(I)}finally{k.f()}}}catch(I){D.e(I)}finally{D.f()}return{VERTICES:4,VERTEX_SHADER_SOURCE:v.vertexShader,FRAGMENT_SHADER_SOURCE:v.fragmentShader,METHOD:T,UNIFORMS:v.uniforms,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:p},{name:"a_edgeAttrIndex",size:1,type:p},{name:"a_baseFontSize",size:1,type:p},{name:"a_charMetrics",size:4,type:p},{name:"a_charDims",size:4,type:p},{name:"a_texCoords",size:4,type:p},{name:"a_labelParams",size:2,type:p},{name:"a_color",size:4,type:y,normalized:!0}].concat(le(f?[{name:"a_borderColor",size:4,type:y,normalized:!0}]:[]),le(A.filter(function(I){return!["a_curvature","curvature"].includes(I.name)}))),CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:p}],CONSTANT_DATA:[[0,0],[1,0],[0,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(m,p){if(p.hidden||!p.text){this.labelGlyphCache.delete(m);return}var y=p.text,T=p.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(y,T);var E=[],A=[],D=0,R=$(y),G;try{for(R.s();!(G=R.n()).done;){var k=G.value,S=k.codePointAt(0);if(S===void 0){E.push(void 0),A.push(D);continue}var N=this.atlasManager.getGlyph(S,T);E.push(N),A.push(D),N&&(D+=N.advance)}}catch(z){R.e(z)}finally{R.f()}this.labelGlyphCache.set(m,{glyphs:E,xOffsets:A,totalWidth:D})}},{key:"processCharacter",value:function(m,p,y,T){var E,A,D,R=this.floats,G=this.STRIDE,k=m*G,S=this.labelGlyphCache.get(p.parentKey);if(!S||!S.glyphs[T]){for(var N=0;N<G;N++)R[k+N]=0;return}var z=S.glyphs[T],I=S.xOffsets[T],w=g.labelColor,P=w&&Se(w)==="object"&&"color"in w&&w.color?w.color:p.color,L=vt(P),M=k;R[M++]=p.edgeIndex,R[M++]=(E=(A=this.edgeAttributeTexture)===null||A===void 0?void 0:A.getIndex(p.parentKey))!==null&&E!==void 0?E:0,R[M++]=p.size,R[M++]=I,R[M++]=z.advance,R[M++]=S.totalWidth,R[M++]=qc(p.position),R[M++]=z.atlasWidth,R[M++]=z.atlasHeight,R[M++]=z.bearingX,R[M++]=-z.bearingY,R[M++]=z.atlasX,R[M++]=z.atlasY,R[M++]=z.atlasWidth,R[M++]=z.atlasHeight;var H=(D=g.labelMargin)!==null&&D!==void 0?D:p.margin;if(R[M++]=H,R[M++]=0,R[M++]=L,f&&s){var j;typeof s.color=="string"?j=s.color:j=s.color.color||"#ffffff",R[M++]=vt(j)}var O=new Set,V=$(l),ee;try{for(V.s();!(ee=V.n()).done;){var ce=ee.value,fe=$(ce.attributes),pe;try{for(fe.s();!(pe=fe.n()).done;){var De=pe.value,ue=De.name.startsWith("a_")?De.name.slice(2):De.name;if(ue!=="curvature"&&!O.has(ue)){O.add(ue);for(var U=0;U<De.size;U++)R[M++]=0}}}catch(Q){fe.e(Q)}finally{fe.f()}}}catch(Q){V.e(Q)}finally{V.f()}}},{key:"processEdgeLabel",value:function(m,p,y){if(this.prepareLabelGlyphs(m,y),this.edgeAttributeTexture&&!y.hidden&&y.text){this.edgeAttributeTexture.allocate(m);var T=this.packedAttributeData;gr(this.attrDescriptors,y.edgeAttributes,T,"",Vc,0),this.edgeAttributeTexture.updateAllAttributes(m,T)}return Be(g,"processLabel",this)([m,p,y])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var m=this.normalProgram.gl,p=this.atlasManager.getTextures();if(p.length!==0){var y=p[0];m.bindTexture(m.TEXTURE_2D,this.atlasTexture),m.texImage2D(m.TEXTURE_2D,0,m.RGBA,y.width,y.height,0,m.RGBA,m.UNSIGNED_BYTE,y.data),m.bindTexture(m.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(m,p){var y=p.gl,T=p.uniformLocations,E=this.atlasManager.getTextures(),A=E.length>0?[E[0].width,E[0].height]:[1,1];if(y.uniformMatrix3fv(T.u_matrix,!1,m.matrix),y.uniform1f(T.u_sizeRatio,m.sizeRatio),y.uniform1f(T.u_correctionRatio,m.correctionRatio),y.uniform1f(T.u_pixelRatio,m.pixelRatio),y.uniform1f(T.u_cameraAngle,m.cameraAngle),y.uniform1f(T.u_sdfBufferPixels,mt.buffer),y.uniform2f(T.u_resolution,m.width,m.height),y.uniform2f(T.u_atlasSize,A[0],A[1]),y.uniform1f(T.u_gamma,this.gamma),y.uniform1f(T.u_sdfBuffer,this.sdfBuffer),y.activeTexture(y.TEXTURE0),y.bindTexture(y.TEXTURE_2D,this.atlasTexture),y.uniform1i(T.u_atlas,0),T.u_nodeDataTexture!==void 0&&y.uniform1i(T.u_nodeDataTexture,m.nodeDataTextureUnit),T.u_nodeDataTextureWidth!==void 0&&y.uniform1i(T.u_nodeDataTextureWidth,m.nodeDataTextureWidth),T.u_edgeDataTexture!==void 0&&y.uniform1i(T.u_edgeDataTexture,m.edgeDataTextureUnit),T.u_edgeDataTextureWidth!==void 0&&y.uniform1i(T.u_edgeDataTextureWidth,m.edgeDataTextureWidth),T.u_edgeFrameTexture!==void 0&&y.uniform1i(T.u_edgeFrameTexture,m.edgeFrameTextureUnit),T.u_edgeFrameTextureWidth!==void 0&&y.uniform1i(T.u_edgeFrameTextureWidth,m.edgeFrameTextureWidth),f&&s&&T.u_borderWidth!==void 0){var D=s.width/mt.buffer*this.sdfBuffer;y.uniform1f(T.u_borderWidth,D)}if(this.edgeAttributeTexture&&T.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(Lt),y.uniform1i(T.u_edgeAttributeTexture,Lt),y.uniform1i(T.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),y.uniform1i(T.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem())),u==="scaled"&&T.u_zoomSizeRatio!==void 0){var R=this.renderer.getSetting("zoomToSizeRatioFunction"),G=1/R(m.zoomRatio);y.uniform1f(T.u_zoomSizeRatio,G)}}},{key:"renderProgram",value:function(m,p){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),this.edgeAttributeTexture&&this.edgeAttributeTexture.upload(),Be(g,"renderProgram",this)([m,p])}},{key:"registerFont",value:function(m){var p=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",y=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:m,weight:p,style:y})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"ensureGlyphsReady",value:function(m,p){var y=p||this.defaultFontKey,T=$(m),E;try{for(T.s();!(E=T.n()).done;){var A=E.value;this.atlasManager.ensureGlyphs(A,y)}}catch(D){T.e(D)}finally{T.f()}this.atlasManager.flush()}},{key:"measureLabelAtlasWidth",value:function(m,p){var y=p||this.defaultFontKey;this.atlasManager.ensureGlyphs(m,y),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var T=0,E=$(m),A;try{for(E.s();!(A=E.n()).done;){var D=A.value,R=D.codePointAt(0);if(R!==void 0){var G=this.atlasManager.getGlyph(R,y);G&&(T+=G.advance)}}}catch(k){E.e(k)}finally{E.f()}return T}},{key:"measureLabel",value:function(m,p,y){var T=this.measureLabelAtlasWidth(m,y),E=p/mt.fontSize;return{width:T*E,height:p,textHeight:p}}},{key:"kill",value:function(){var m=this.normalProgram.gl;this.refreshTimeout!==null&&(clearTimeout(this.refreshTimeout),this.refreshTimeout=null),this.atlasTexture&&(m.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),Be(g,"kill",this)([])}}])})(cs);return F(_,"labelColor",a),F(_,"labelMargin",i),new _(r,n,t)}function Yc(){var r=`
// No extremity - always returns positive (outside)
float extremity_none(vec2 uv, float lengthRatio, float widthRatio) {
  return 1.0;
}
`;return{name:"none",glsl:r,length:0,widthFactor:1,margin:0,uniforms:[],attributes:[]}}function Kc(r,n,t,e,a,i,s){var o,l,u=ps(e),d=u.paths,c=u.layers,h=u.defaultHead,f=u.defaultTail,v=[Yc()].concat(le(u.extremities)),_={},b={};d.forEach(function(k,S){return _[k.name]=S}),v.forEach(function(k,S){return b[k.name]=S});var g=(o=b[h])!==null&&o!==void 0?o:0,x=(l=b[f])!==null&&l!==void 0?l:0,m=null,p=at([].concat(le(d),le(c))),y=(function(k){function S(N,z,I){var w;be(this,S),m||(m=Si({paths:d,extremities:v,layers:c,antialias:a})),w=Oe(this,S,[N,z,I]),F(w,"layerLifecycles",new Map),F(w,"needsShaderRegeneration",!1),F(w,"edgeAttributeTexture",null),F(w,"layout",p),F(w,"attrDescriptors",[]),F(w,"lifecycleIndexOffset",d.length),w._pickingBuffer=z,w.edgeAttributeTexture=new hr(N,w.layout),w.packedAttributeData=new Float32Array(w.layout.floatsPerItem),c.forEach(function(L,M){if(L.lifecycle){var H={gl:N,renderer:{refresh:function(){return I.refresh()}},getUniformLocation:function(O){return N.getUniformLocation(w.normalProgram.program,O)},requestShaderRegeneration:function(){w.needsShaderRegeneration=!0},requestRefresh:function(){I.refresh()}};w.layerLifecycles.set(M,L.lifecycle(H))}}),w.layerLifecycles.forEach(function(L){var M;return(M=L.init)===null||M===void 0?void 0:M.call(L)});var P=new Map;return w.layerLifecycles.forEach(function(L,M){L.getAttributeData&&P.set(d.length+M,L)}),w.attrDescriptors=fr([].concat(le(d),le(c)),w.layout,P),w}return Ue(S,k),ye(S,[{key:"getAttributeTexture",value:function(){return this.edgeAttributeTexture}},{key:"resolveEdgeIds",value:function(z,I,w){var P=z,L=0,M=g,H=x,j=I?P.selfLoopPath:w&&P.parallelPath?P.parallelPath:P.path;j&&_[j]!==void 0&&(L=_[j]),P.head&&P.head!=="none"&&b[P.head]!==void 0&&(M=b[P.head]),P.tail&&P.tail!=="none"&&b[P.tail]!==void 0&&(H=b[P.tail]);var O=v[M],V=v[H];return{pathId:L,headId:M,tailId:H,headLengthRatio:Ct(O.length)?0:O.length,tailLengthRatio:Ct(V.length)?0:V.length}}},{key:"getDefinition",value:function(){var z=WebGL2RenderingContext,I=z.TRIANGLE_STRIP,w=I,P=m;return{VERTICES:P.verticesPerEdge,VERTEX_SHADER_SOURCE:P.vertexShader,FRAGMENT_SHADER_SOURCE:P.fragmentShader,METHOD:w,UNIFORMS:P.uniforms,ATTRIBUTES:P.attributes,CONSTANT_ATTRIBUTES:P.constantAttributes,CONSTANT_DATA:P.constantData}}},{key:"maybeRegenerateShaders",value:function(){var z=this;if(this.needsShaderRegeneration){this.needsShaderRegeneration=!1;var I=c.map(function(O,V){var ee=z.layerLifecycles.get(V);return ee!=null&&ee.regenerate?ee.regenerate():O});m=Si({paths:d,extremities:v,layers:I,antialias:this.renderer.getSetting("antialiasEdges")});var w=this.normalProgram.gl,P=this.normalProgram,L=P.program,M=P.buffer,H=P.vertexShader,j=P.fragmentShader;w.deleteProgram(L),w.deleteBuffer(M),w.deleteShader(H),w.deleteShader(j),this.normalProgram=this.getProgramInfo("normal",w,m.vertexShader,m.fragmentShader,this._pickingBuffer)}}},{key:"process",value:function(z,I,w,P,L,M){var H=I*this.STRIDE;if(L.visibility==="hidden"||w.visibility==="hidden"||P.visibility==="hidden"){for(var j=H+this.STRIDE;H<j;H++)this.floats[H]=0;this.floats[I*this.STRIDE]=us;return}this.processVisibleItem(rr(z),H,w,P,L,M)}},{key:"processVisibleItem",value:function(z,I,w,P,L,M){var H,j=this.floats,O=this.ints;j[I++]=M,j[I++]=vt(L.color),O[I++]=z,j[I++]=(H=L.opacity)!==null&&H!==void 0?H:1;var V=this.packedAttributeData;gr(this.attrDescriptors,L,V,L.color,this.layerLifecycles,this.lifecycleIndexOffset),this.edgeAttributeTexture.updateAllAttributesAtRow(M,V)}},{key:"setUniforms",value:function(z,I){var w=this,P=I.gl,L=I.uniformLocations;L.u_matrix&&P.uniformMatrix3fv(L.u_matrix,!1,z.matrix),L.u_sizeRatio&&P.uniform1f(L.u_sizeRatio,z.sizeRatio),L.u_correctionRatio&&P.uniform1f(L.u_correctionRatio,z.correctionRatio),L.u_zoomRatio&&P.uniform1f(L.u_zoomRatio,z.zoomRatio),L.u_pixelRatio&&P.uniform1f(L.u_pixelRatio,z.pixelRatio),L.u_cameraAngle&&P.uniform1f(L.u_cameraAngle,z.cameraAngle),L.u_feather&&P.uniform1f(L.u_feather,z.antiAliasingFeather),L.u_minEdgeThickness&&P.uniform1f(L.u_minEdgeThickness,z.minEdgeThickness),L.u_pickingPadding&&P.uniform1f(L.u_pickingPadding,z.edgePickingPadding),L.u_nodeDataTexture&&P.uniform1i(L.u_nodeDataTexture,z.nodeDataTextureUnit),L.u_nodeDataTextureWidth&&P.uniform1i(L.u_nodeDataTextureWidth,z.nodeDataTextureWidth),L.u_edgeDataTexture&&P.uniform1i(L.u_edgeDataTexture,z.edgeDataTextureUnit),L.u_edgeDataTextureWidth&&P.uniform1i(L.u_edgeDataTextureWidth,z.edgeDataTextureWidth),L.u_edgeFrameTexture&&P.uniform1i(L.u_edgeFrameTexture,z.edgeFrameTextureUnit),L.u_edgeFrameTextureWidth&&P.uniform1i(L.u_edgeFrameTextureWidth,z.edgeFrameTextureWidth),this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&(this.edgeAttributeTexture.bind(Lt),L.u_edgeAttributeTexture&&P.uniform1i(L.u_edgeAttributeTexture,Lt),L.u_edgeAttributeTextureWidth&&P.uniform1i(L.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),L.u_edgeAttributeTexelsPerEdge&&P.uniform1i(L.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()));var M=new Set;d.forEach(function(H){H.uniforms.forEach(function(j){M.has(j.name)||(M.add(j.name),w.setTypedUniform(j,I))})}),v.forEach(function(H){H.uniforms.forEach(function(j){M.has(j.name)||(M.add(j.name),w.setTypedUniform(j,I))})}),c.forEach(function(H){H.uniforms.forEach(function(j){M.has(j.name)||(M.add(j.name),w.setTypedUniform(j,I))})})}},{key:"render",value:function(z,I,w){this.maybeRegenerateShaders(),Be(S,"render",this)([z,I,w])}},{key:"renderProgram",value:function(z,I){this.layerLifecycles.forEach(function(w){var P;return(P=w.beforeRender)===null||P===void 0?void 0:P.call(w)}),Be(S,"renderProgram",this)([z,I])}},{key:"uploadAttributeTexture",value:function(){this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&this.edgeAttributeTexture.upload()}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(z){var I;return(I=z.kill)===null||I===void 0?void 0:I.call(z)}),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),Be(S,"kill",this)([])}}])})(Pt),T=v[g],E=v[x],A=Z({paths:d,headLengthRatio:Ct(T.length)?0:T.length,tailLengthRatio:Ct(E.length)?0:E.length},e.label),D=ys(A),R=function(){return{labelProgram:Xc(r,null,t,A),labelBackgroundProgram:Wc(r,n,t,{shaderConfig:D})}},G=new kc(r,{paths:d,extremities:v,layers:c,nodeShapes:i,nodeLayers:s});return{edgeProgram:new y(r,null,t),createLabelPrograms:R,framePass:G}}function Zc(r){return Se(r)==="object"&&"uniforms"in r&&Array.isArray(r.uniforms)}function Qc(r){return Se(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function Jc(r){return Se(r)==="object"&&"uniforms"in r&&"attributes"in r&&"segments"in r}function eh(r){return Se(r)==="object"&&"uniforms"in r&&"attributes"in r&&"length"in r}function th(r){return Se(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function nh(r){return Se(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function rh(r){return Se(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function ah(r){return Se(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function ih(r){if(Zc(r))return r;if(nh(r))return{name:r.name,glsl:r.glsl,inradiusFactor:r.inradiusFactor,uniforms:[]};throw new Error("Invalid node shape specification: ".concat(JSON.stringify(r)))}function oh(r){if(Qc(r))return r;if(Mu(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid node layer specification: ".concat(JSON.stringify(r)))}function sh(r){if(Jc(r))return r;if(rh(r))return{name:r.name,glsl:r.glsl,segments:r.segments,uniforms:[],attributes:[]};throw new Error("Invalid edge path specification: ".concat(JSON.stringify(r)))}function lh(r){if(th(r))return r;if(Wu(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid edge layer specification: ".concat(JSON.stringify(r)))}function uh(r){if(eh(r))return r;if(ah(r))return{name:r.name,glsl:r.glsl,length:r.length,widthFactor:r.widthFactor,margin:0,uniforms:[],attributes:[]};throw new Error("Invalid edge extremity specification: ".concat(JSON.stringify(r)))}function xs(r){var n,t,e=(n=r?.shapes)!==null&&n!==void 0?n:Kr.shapes,a=(t=r?.layers)!==null&&t!==void 0?t:Kr.layers,i=e.map(ih),s=a.map(oh);if(i.length===0)throw new Error("At least one node shape must be specified.");if(s.length===0)throw new Error("At least one node layer must be specified.");return{shapes:i,layers:s}}function dh(r){var n,t,e,a=(n=r?.paths)!==null&&n!==void 0?n:Kn.paths,i=(t=r?.extremities)!==null&&t!==void 0?t:Kn.extremities,s=(e=r?.layers)!==null&&e!==void 0?e:Kn.layers,o=a.map(sh),l=i.map(uh).filter(function(d){return d!==null}),u=s.map(lh);if(o.length===0)throw new Error("At least one edge path must be specified.");if(u.length===0)throw new Error("At least one edge layer must be specified.");return{paths:o,extremities:l,layers:u}}function _s(r,n){var t={},e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.variables&&Object.assign(t,i.variables)}}catch(s){e.e(s)}finally{e.f()}return Object.assign(t,n||{}),t}function ch(r,n,t,e,a){var i=xs(e),s=i.shapes,o=i.layers,l=_s(s,e?.variables),u=dc(r,n,t,{shapes:s,layers:o,label:e?.label,backdrop:e?.backdrop,labelAttachments:e?.labelAttachments},a);return Z(Z({},u),{},{variables:l})}function hh(r,n,t,e,a,i){var s=dh(e),o=s.paths,l=s.extremities,u=s.layers,d=xs(i),c=d.shapes,h=d.layers,f=_s(o,e?.variables),v=Kc(r,n,t,{paths:o,extremities:l,layers:u,defaultHead:e?.defaultHead,defaultTail:e?.defaultTail,label:e?.label},a,c,h);return Z(Z({},v),{},{variables:f,paths:o})}var fh=2;function gh(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:fh,a=n.canvas,i=a.width,s=a.height,o=t.x,l=t.y,u=t.rowHeight,d=t.maxRowWidth,c={},h=[],f=$(r),v;try{for(f.s();!(v=f.n()).done;){var _=v.value,b=_.width+e,g=_.height+e;if(b>i||g>s||o+b>i&&l+u+g>s){h.push(_);continue}o+b>i&&(d=Math.max(d,o),o=0,l+=u,u=g),_.draw(n,o,l),c[_.key]={x:o,y:l,width:_.width,height:_.height},o+=b,u=Math.max(u,g)}}catch(x){f.e(x)}finally{f.f()}return d=Math.max(d,o),{atlas:c,cursor:{x:o,y:l,rowHeight:u,maxRowWidth:d},remaining:h}}function Ke(r,n,t,e){var a=Object.defineProperty;try{a({},"",{})}catch{a=0}Ke=function(i,s,o,l){function u(d,c){Ke(i,d,function(h){return this._invoke(d,c,h)})}s?a?a(i,s,{value:o,enumerable:!l,configurable:!l,writable:!l}):i[s]=o:(u("next",0),u("throw",1),u("return",2))},Ke(r,n,t,e)}function Qe(){var r,n,t=typeof Symbol=="function"?Symbol:{},e=t.iterator||"@@iterator",a=t.toStringTag||"@@toStringTag";function i(f,v,_,b){var g=v&&v.prototype instanceof o?v:o,x=Object.create(g.prototype);return Ke(x,"_invoke",(function(m,p,y){var T,E,A,D=0,R=y||[],G=!1,k={p:0,n:0,v:r,a:S,f:S.bind(r,4),d:function(N,z){return T=N,E=0,A=r,k.n=z,s}};function S(N,z){for(E=N,A=z,n=0;!G&&D&&!I&&n<R.length;n++){var I,w=R[n],P=k.p,L=w[2];N>3?(I=L===z)&&(A=w[(E=w[4])?5:(E=3,3)],w[4]=w[5]=r):w[0]<=P&&((I=N<2&&P<w[1])?(E=0,k.v=z,k.n=w[1]):P<L&&(I=N<3||w[0]>z||z>L)&&(w[4]=N,w[5]=z,k.n=L,E=0))}if(I||N>1)return s;throw G=!0,z}return function(N,z,I){if(D>1)throw TypeError("Generator is already running");for(G&&z===1&&S(z,I),E=z,A=I;(n=E<2?r:A)||!G;){T||(E?E<3?(E>1&&(k.n=-1),S(E,A)):k.n=A:k.v=A);try{if(D=2,T){if(E||(N="next"),n=T[N]){if(!(n=n.call(T,A)))throw TypeError("iterator result is not an object");if(!n.done)return n;A=n.value,E<2&&(E=0)}else E===1&&(n=T.return)&&n.call(T),E<2&&(A=TypeError("The iterator does not provide a '"+N+"' method"),E=1);T=r}else if((n=(G=k.n<0)?A:m.call(p,k))!==s)break}catch(w){T=r,E=1,A=w}finally{D=1}}return{value:n,done:G}}})(f,_,b),!0),x}var s={};function o(){}function l(){}function u(){}n=Object.getPrototypeOf;var d=[][e]?n(n([][e]())):(Ke(n={},e,function(){return this}),n),c=u.prototype=o.prototype=Object.create(d);function h(f){return Object.setPrototypeOf?Object.setPrototypeOf(f,u):(f.__proto__=u,Ke(f,a,"GeneratorFunction")),f.prototype=Object.create(c),f}return l.prototype=u,Ke(c,"constructor",u),Ke(u,"constructor",l),l.displayName="GeneratorFunction",Ke(u,a,"GeneratorFunction"),Ke(c),Ke(c,a,"Generator"),Ke(c,e,function(){return this}),Ke(c,"toString",function(){return"[object Generator]"}),(Qe=function(){return{w:i,m:h}})()}function wi(r,n,t,e,a,i,s){try{var o=r[i](s),l=o.value}catch(u){return void t(u)}o.done?n(l):Promise.resolve(l).then(e,a)}function rn(r){return function(){var n=this,t=arguments;return new Promise(function(e,a){var i=r.apply(n,t);function s(l){wi(i,e,a,s,o,"next",l)}function o(l){wi(i,e,a,s,o,"throw",l)}s(void 0)})}}var Hn=new Map,Ai=!1;function ph(r){return new Promise(function(n,t){var e=new FileReader;e.onload=function(){return n(e.result)},e.onerror=t,e.readAsDataURL(r)})}function vh(r){if(!Hn.has(r)){var n=fetch(r).then(function(t){return t.blob()}).then(ph).catch(function(){return Hn.delete(r),null});Hn.set(r,n)}return Hn.get(r)}function mh(r){return ra.apply(this,arguments)}function ra(){return ra=rn(Qe().m(function r(n){var t,e,a;return Qe().w(function(i){for(;;)switch(i.n){case 0:return t=document.createElement("div"),t.innerHTML=n,e=Array.from(t.querySelectorAll("img[src]")),a=e.filter(function(s){return!s.getAttribute("src").startsWith("data:")}),i.n=1,Promise.all(a.map((function(){var s=rn(Qe().m(function o(l){var u;return Qe().w(function(d){for(;;)switch(d.n){case 0:return d.n=1,vh(l.getAttribute("src"));case 1:u=d.v,u&&l.setAttribute("src",u);case 2:return d.a(2)}},o)}));return function(o){return s.apply(this,arguments)}})()));case 1:return i.a(2,t.innerHTML)}},r)})),ra.apply(this,arguments)}function Ts(r){return aa.apply(this,arguments)}function aa(){return aa=rn(Qe().m(function r(n){var t,e,a,i,s,o,l,u,d,c,h,f,v,_=arguments;return Qe().w(function(b){for(;;)switch(b.n){case 0:if(t=_.length>1&&_[1]!==void 0?_[1]:1,e=n instanceof SVGElement?new XMLSerializer().serializeToString(n):n,a=new DOMParser,i=a.parseFromString(e,"image/svg+xml"),s=i.querySelector("svg"),s){b.n=1;break}return b.a(2,null);case 1:if(o=parseFloat(s.getAttribute("width")||""),l=parseFloat(s.getAttribute("height")||""),(!(o>0)||!(l>0))&&(u=s.getAttribute("viewBox"),u&&(d=u.trim().split(/[\s,]+/),o=parseFloat(d[2]),l=parseFloat(d[3]))),!(!(o>0)||!(l>0))){b.n=2;break}return console.warn("Sigma: SVG label attachment has no parseable dimensions — skipped."),b.a(2,null);case 2:return c=Math.ceil(o*t),h=Math.ceil(l*t),f=new Blob([e],{type:"image/svg+xml"}),v=URL.createObjectURL(f),b.a(2,new Promise(function(g){var x=new Image;x.onload=function(){var m=document.createElement("canvas");m.width=c,m.height=h,m.getContext("2d").drawImage(x,0,0,c,h),URL.revokeObjectURL(v);try{m.getContext("2d").getImageData(0,0,1,1)}catch(p){if(p instanceof DOMException&&p.name==="SecurityError"){Ai||(Ai=!0,console.warn('Sigma: A label attachment was skipped because the rendered canvas is tainted. SVG with <foreignObject> (used by the "html" attachment type) is blocked in Chromium and Safari. Use type: "canvas" with Canvas 2D rendering instead.')),g(null);return}throw p}g(m)},x.onerror=function(){URL.revokeObjectURL(v),g(null)},x.src=v}))}},r)})),aa.apply(this,arguments)}function bh(r,n){var t=document.createElement("div");t.style.cssText="position:fixed;left:-99999px;top:0;visibility:hidden;width:max-content;height:max-content",t.innerHTML=(n?"<style>".concat(n,"</style>"):"")+r,document.body.appendChild(t);var e=t.getBoundingClientRect(),a=e.width,i=e.height;return document.body.removeChild(t),{width:Math.ceil(a),height:Math.ceil(i)}}function yh(r,n,t,e){return ia.apply(this,arguments)}function ia(){return ia=rn(Qe().m(function r(n,t,e,a){var i,s,o,l,u,d,c,h,f=arguments;return Qe().w(function(v){for(;;)switch(v.n){case 0:return i=f.length>4&&f[4]!==void 0?f[4]:1,s=n instanceof HTMLElement?n.outerHTML:n,v.n=1,mh(s);case 1:return o=v.v,(e==null||a==null)&&(l=bh(o,t),e=e??l.width,a=a??l.height),u=Math.ceil(e*i),d=Math.ceil(a*i),c=t?"<style>".concat(t,"</style>"):"",h='<svg xmlns="http://www.w3.org/2000/svg" '+'width="'.concat(u,'" height="').concat(d,'" viewBox="0 0 ').concat(e," ").concat(a,'">')+'<foreignObject width="'.concat(e,'" height="').concat(a,'">')+'<body xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0">'.concat(c).concat(o,"</body>")+"</foreignObject></svg>",v.a(2,Ts(h,1))}},r)})),ia.apply(this,arguments)}function xh(r){return oa.apply(this,arguments)}function oa(){return oa=rn(Qe().m(function r(n){var t,e=arguments,a;return Qe().w(function(i){for(;;)switch(i.n){case 0:t=e.length>1&&e[1]!==void 0?e[1]:1,a=n.type,i.n=a==="canvas"?1:a==="svg"?2:a==="html"?3:4;break;case 1:return i.a(2,n.canvas);case 2:return i.a(2,Ts(n.svg,t));case 3:return i.a(2,yh(n.html,n.css,n.width,n.height,t));case 4:return i.a(2)}},r)})),oa.apply(this,arguments)}var Yt=2048,_h=(function(){function r(n,t,e){be(this,r),F(this,"cache",new Map),F(this,"pending",new Set),F(this,"atlas",{}),F(this,"glTexture",null),F(this,"dirty",!0),this.gl=n,this.renderers=t,this.scheduleRender=e,this.packCanvas=document.createElement("canvas"),this.packCanvas.width=Yt,this.packCanvas.height=Yt,this.packCtx=this.packCanvas.getContext("2d")}return ye(r,[{key:"renderAttachment",value:function(t,e,a){var i=this,s="".concat(t,":").concat(e);if(!(this.cache.has(s)||this.pending.has(s))){var o=this.renderers[e];if(o){var l=o(a);if(l){this.pending.add(s);var u=a.pixelRatio;Promise.resolve(l).then((function(){var d=rn(Qe().m(function c(h){var f;return Qe().w(function(v){for(;;)switch(v.n){case 0:if(i.pending.has(s)){v.n=1;break}return v.a(2);case 1:if(i.pending.delete(s),h){v.n=2;break}return v.a(2);case 2:return v.n=3,xh(h,u);case 3:if(f=v.v,!(!f||f.width===0||f.height===0)){v.n=4;break}return v.a(2);case 4:i.cache.set(s,{image:f,width:f.width,height:f.height}),i.dirty=!0,i.scheduleRender();case 5:return v.a(2)}},c)}));return function(c){return d.apply(this,arguments)}})())}}}}},{key:"regenerateAtlas",value:function(){if(this.dirty){this.dirty=!1;var t=[];if(this.cache.forEach(function(u,d){t.push({key:d,width:u.width,height:u.height,draw:function(h,f,v){h.drawImage(u.image,f,v)}})}),t.length===0){this.atlas={},this.deleteGLTexture();return}var e={x:0,y:0,rowHeight:0,maxRowWidth:0};this.packCtx.clearRect(0,0,Yt,Yt);var a=gh(t,this.packCtx,e),i=a.atlas,s=a.remaining;this.atlas=i,s.length>0&&console.warn("Sigma: ".concat(s.length," label attachment(s) could not fit in the ").concat(Yt,"x").concat(Yt," atlas and will not be rendered.")),this.deleteGLTexture();var o=this.gl,l=o.createTexture();o.activeTexture(o.TEXTURE0+Pa),o.bindTexture(o.TEXTURE_2D,l),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,o.RGBA,o.UNSIGNED_BYTE,this.packCanvas),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),this.glTexture=l}}},{key:"bindTexture",value:function(t){if(this.glTexture){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.glTexture)}}},{key:"getEntry",value:function(t,e){var a="".concat(t,":").concat(e);return this.atlas[a]||null}},{key:"invalidateNode",value:function(t){var e="".concat(t,":"),a=$(this.cache.keys()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;s.startsWith(e)&&(this.cache.delete(s),this.dirty=!0)}}catch(d){a.e(d)}finally{a.f()}var o=$(this.pending),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;u.startsWith(e)&&this.pending.delete(u)}}catch(d){o.e(d)}finally{o.f()}}},{key:"restore",value:function(){this.glTexture=null,this.dirty=!0}},{key:"clear",value:function(){this.cache.clear(),this.pending.clear(),this.atlas={},this.dirty=!0,this.deleteGLTexture()}},{key:"kill",value:function(){this.clear(),this.packCanvas=null,this.packCtx=null,this.gl=null}},{key:"deleteGLTexture",value:function(){this.glTexture&&(this.gl.deleteTexture(this.glTexture),this.glTexture=null)}}])})(),Ri=(function(){function r(n){be(this,r),F(this,"buckets",new Map),F(this,"keyDepth",new Map);var t=$(n),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;this.buckets.set(a,new Set)}}catch(i){t.e(i)}finally{t.f()}}return ye(r,[{key:"has",value:function(t){return this.keyDepth.has(t)}},{key:"getBucket",value:function(t){return this.buckets.get(t)}},{key:"set",value:function(t,e){var a,i=this.keyDepth.get(t);if(i!==e){var s=this.buckets.get(e);if(!s)throw new Error('Sigma: "'.concat(e,'" is not a declared depth layer'));i!==void 0&&((a=this.buckets.get(i))===null||a===void 0||a.delete(t)),s.add(t),this.keyDepth.set(t,e)}}},{key:"remove",value:function(t){var e=this.keyDepth.get(t);e!==void 0&&(this.buckets.get(e).delete(t),this.keyDepth.delete(t))}},{key:"clearAll",value:function(){var t=$(this.buckets.values()),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;a.clear()}}catch(i){t.e(i)}finally{t.f()}this.keyDepth.clear()}},{key:"getSorted",value:function(t,e){var a=this.buckets.get(t);return!a||a.size===0?[]:le(a).sort(function(i,s){return e(i)-e(s)})}}])})(),Th=(function(r){function n(t,e){return be(this,n),Oe(this,n,[t,2,e])}return Ue(n,r),ye(n,[{key:"updateNode",value:function(e,a,i,s,o,l,u,d){var c=this.indexMap.get(e);if(c===void 0)throw new Error('Node "'.concat(e,'" not allocated in NodeDataTexture'));var h=Ut(d),f=ke(h,4),v=f[0],_=f[1],b=f[2],g=f[3],x=c*2*4;this.data[x]=a,this.data[x+1]=i,this.data[x+2]=s,this.data[x+3]=o,this.data[x+4]=l,this.data[x+5]=u,this.data[x+6]=v*65536+_*256+b,this.data[x+7]=g/255,this.markDirty(c)}}])})(ka),Sh=1024,Eh=1.5,Di=(function(){function r(n,t){var e;if(be(this,r),F(this,"texture",null),F(this,"framebuffer",null),!n.getExtension("EXT_color_buffer_float"))throw new Error("sigma: EXT_color_buffer_float is required for label/edge placement but is unavailable in this WebGL2 context.");this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.channels=t.channels,this.capacity=this.roundUpToPowerOfTwo((e=t.initialCapacity)!==null&&e!==void 0?e:Sh);var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.create()}return ye(r,[{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"computeDimensions",value:function(t){var e=Math.min(t,this.maxTextureSize),a=Math.ceil(t/e);return{width:e,height:a}}},{key:"create",value:function(){var t=this.gl,e=this.channels===1?t.R32F:t.RGBA32F,a=this.channels===1?t.RED:t.RGBA;if(this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,e,this.textureWidth,this.textureHeight,0,a,t.FLOAT,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),this.framebuffer=t.createFramebuffer(),t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,this.texture,0),t.checkFramebufferStatus(t.FRAMEBUFFER)!==t.FRAMEBUFFER_COMPLETE)throw new Error("sigma: float framebuffer for frame-pass placement is incomplete.");t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindTexture(t.TEXTURE_2D,null)}},{key:"ensureCapacity",value:function(t){if(!(t<=this.capacity)){var e=this.gl;this.capacity=this.roundUpToPowerOfTwo(Math.ceil(t*Eh));var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.texture&&e.deleteTexture(this.texture),this.framebuffer&&e.deleteFramebuffer(this.framebuffer),this.create()}}},{key:"bindAsRenderTarget",value:function(){var t=this.gl;t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.viewport(0,0,this.textureWidth,this.textureHeight)}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"restore",value:function(){this.gl.getExtension("EXT_color_buffer_float"),this.create()}},{key:"kill",value:function(){var t=this.gl;this.texture&&(t.deleteTexture(this.texture),this.texture=null),this.framebuffer&&(t.deleteFramebuffer(this.framebuffer),this.framebuffer=null)}}])})(),wh=(function(r){function n(t,e){return be(this,n),Oe(this,n,[t,2,e])}return Ue(n,r),ye(n,[{key:"updateEdge",value:function(e,a,i,s,o,l){var u=arguments.length>6&&arguments[6]!==void 0?arguments[6]:0,d=arguments.length>7&&arguments[7]!==void 0?arguments[7]:0,c=arguments.length>8&&arguments[8]!==void 0?arguments[8]:0,h=this.indexMap.get(e);if(h===void 0)throw new Error('Edge "'.concat(e,'" not allocated in EdgeDataTexture'));var f=h*this.TEXELS_PER_ITEM*4;this.data[f+0]=a,this.data[f+1]=i,this.data[f+2]=s,this.data[f+3]=0,this.data[f+4]=o,this.data[f+5]=l,this.data[f+6]=u,this.data[f+7]=(d&15)<<4|c&15,this.markDirty(h)}}])})(ka);function Ah(r,n){if(r==null)return{};var t={};for(var e in r)if({}.hasOwnProperty.call(r,e)){if(n.indexOf(e)!==-1)continue;t[e]=r[e]}return t}function Ci(r,n){if(r==null)return{};var t,e,a=Ah(r,n);if(Object.getOwnPropertySymbols){var i=Object.getOwnPropertySymbols(r);for(e=0;e<i.length;e++)t=i[e],n.indexOf(t)===-1&&{}.propertyIsEnumerable.call(r,t)&&(a[t]=r[t])}return a}var Rh=["factor"],Dh=["factor"],ki=1.5,Cr={x:.5,y:.5,angle:0,ratio:1},Li=(function(r){function n(){var t;be(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Oe(this,n,[].concat(a)),F(t,"minRatio",null),F(t,"maxRatio",null),F(t,"enabled",!0),F(t,"enabledZooming",!0),F(t,"enabledPanning",!0),F(t,"enabledRotation",!0),F(t,"constrainState",null),F(t,"state",Z({},Cr)),F(t,"previousState",Z({},Cr)),F(t,"nextFrame",null),F(t,"currentAnimationFrom",null),F(t,"currentAnimationTo",null),F(t,"animationCallback",null),t}return Ue(n,r),ye(n,[{key:"x",get:function(){return this.state.x}},{key:"y",get:function(){return this.state.y}},{key:"angle",get:function(){return this.state.angle}},{key:"ratio",get:function(){return this.state.ratio}},{key:"getState",value:function(){return Z({},this.state)}},{key:"getPreviousState",value:function(){return Z({},this.previousState)}},{key:"getBoundedRatio",value:function(e){var a=e;return typeof this.minRatio=="number"&&(a=Math.max(a,this.minRatio)),typeof this.maxRatio=="number"&&(a=Math.min(a,this.maxRatio)),a}},{key:"validateState",value:function(e){var a=this.getState();return this.enabledPanning&&typeof e.x=="number"&&(a.x=e.x),this.enabledPanning&&typeof e.y=="number"&&(a.y=e.y),this.enabledZooming&&typeof e.ratio=="number"&&(a.ratio=this.getBoundedRatio(e.ratio)),this.enabledRotation&&typeof e.angle=="number"&&(a.angle=e.angle),this.constrainState?this.constrainState(a):a}},{key:"isAnimating",value:function(){return this.nextFrame!==null}},{key:"setState",value:function(e){if(!this.enabled)return this;var a=this.validateState(e);return fd(this.state,a)?this:(this.previousState=this.state,this.state=a,this.emit("updated",this.getState()),this)}},{key:"updateState",value:function(e){return this.setState(e(this.getState())),this}},{key:"animate",value:function(e,a){var i=this;return this.enabled?new Promise(function(s){return i.runAnimation(e,Z(Z({},vd),a),s)}):Promise.resolve()}},{key:"cancelAnimation",value:function(){return this.nextFrame!==null&&(cancelAnimationFrame(this.nextFrame),this.nextFrame=null),this.resolveAnimation(),this.emitAnimationEnd(!1),this}},{key:"zoomIn",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?ki:a,s=Ci(e,Rh);return this.animate({ratio:this.ratio/i},s)}},{key:"zoomOut",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?ki:a,s=Ci(e,Dh);return this.animate({ratio:this.ratio*i},s)}},{key:"reset",value:function(e){return this.animate(Cr,e)}},{key:"runAnimation",value:function(e,a,i){var s=this,o=Vo(a.easing),l=Date.now(),u=this.getState(),d=this.validateState(e),c=function(){if(!s.enabled){s.cancelAnimation();return}var f=a.duration>0?(Date.now()-l)/a.duration:1;if(f>=1){s.nextFrame=null,s.setState(d),s.resolveAnimation(),s.emitAnimationEnd(!0);return}var v=o(f);s.setState({x:u.x+(d.x-u.x)*v,y:u.y+(d.y-u.y)*v,angle:u.angle+(d.angle-u.angle)*v,ratio:u.ratio+(d.ratio-u.ratio)*v}),s.nextFrame=requestAnimationFrame(c)};this.cancelAnimation(),this.currentAnimationFrom=u,this.currentAnimationTo=d,this.animationCallback=i,this.emit("animationStart",{from:u,to:d}),c()}},{key:"resolveAnimation",value:function(){var e=this.animationCallback;this.animationCallback=null,e&&e()}},{key:"emitAnimationEnd",value:function(e){var a=this.currentAnimationFrom,i=this.currentAnimationTo;!a||!i||(this.currentAnimationFrom=null,this.currentAnimationTo=null,this.emit("animationEnd",{from:a,to:i,completed:e}))}}],[{key:"from",value:function(e){var a=new n;return a.setState(e)}}])})(Sa);function Ze(r,n){var t=n.getBoundingClientRect();return{x:r.clientX-t.left,y:r.clientY-t.top}}function pt(r,n){var t=Z(Z({},Ze(r,n)),{},{sigmaDefaultPrevented:!1,preventSigmaDefault:function(){t.sigmaDefaultPrevented=!0},original:r});return t}function Gt(r){var n="x"in r?r:Z(Z({},r.touches[0]||r.previousTouches[0]),{},{original:r.original,sigmaDefaultPrevented:r.sigmaDefaultPrevented,preventSigmaDefault:function(){r.sigmaDefaultPrevented=!0,n.sigmaDefaultPrevented=!0}});return n}function Ch(r,n){var t=pt(r,n);return t.delta=Ss(r),t}var kh=2;function Jn(r){for(var n=[],t=0,e=Math.min(r.length,kh);t<e;t++)n.push(r[t]);return n}function xn(r,n,t){var e={touches:Jn(r.touches).map(function(a){return Ze(a,t)}),previousTouches:n.map(function(a){return Ze(a,t)}),sigmaDefaultPrevented:!1,preventSigmaDefault:function(){e.sigmaDefaultPrevented=!0},original:r};return e}function Ss(r){if(typeof r.deltaY<"u")return r.deltaY*-3/360;if(typeof r.detail<"u")return r.detail/-9;throw new Error("Captor: could not extract delta from event.")}var Es=(function(r){function n(t,e){var a;return be(this,n),a=Oe(this,n),a.container=t,a.renderer=e,a}return Ue(n,r),ye(n)})(Sa),Lh=["doubleClickTimeout","doubleClickZoomingDuration","doubleClickZoomingRatio","dragTimeout","draggedEventsTolerance","enableCameraMouseRotation","gestureTarget","inertiaDuration","inertiaRatio","zoomDuration","zoomingRatio"],Ph=Lh.reduce(function(r,n){return Z(Z({},r),{},F({},n,Ea[n]))},{});function _n(r){return r instanceof PointerEvent&&r.pointerType==="touch"}var Ih=(function(r){function n(t,e){var a;return be(this,n),a=Oe(this,n,[t,e]),F(a,"enabled",!0),F(a,"draggedEvents",0),F(a,"downStartTime",null),F(a,"lastMouseX",null),F(a,"lastMouseY",null),F(a,"isMouseDown",!1),F(a,"isMoving",!1),F(a,"isPanningStage",!1),F(a,"movingTimeout",null),F(a,"startCameraState",null),F(a,"clicks",0),F(a,"doubleClickTimeout",null),F(a,"isRightMouseDown",!1),F(a,"startRotationAngle",null),F(a,"startCameraAngle",null),F(a,"currentWheelDirection",0),F(a,"lastWheelAnimationId",0),F(a,"settings",Ph),a.handleRightClick=a.handleRightClick.bind(a),a.handleDown=a.handleDown.bind(a),a.handleUp=a.handleUp.bind(a),a.handleMove=a.handleMove.bind(a),a.handleWheel=a.handleWheel.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleEnter=a.handleEnter.bind(a),t.addEventListener("contextmenu",a.handleRightClick,{capture:!1}),t.addEventListener("pointerdown",a.handleDown,{capture:!1}),t.addEventListener("wheel",a.handleWheel,{capture:!1,passive:!1}),t.addEventListener("pointerleave",a.handleLeave,{capture:!1}),t.addEventListener("pointerenter",a.handleEnter,{capture:!1}),document.addEventListener("pointermove",a.handleMove,{capture:!1}),document.addEventListener("pointerup",a.handleUp,{capture:!1}),a}return Ue(n,r),ye(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("contextmenu",this.handleRightClick),e.removeEventListener("pointerdown",this.handleDown),e.removeEventListener("wheel",this.handleWheel),e.removeEventListener("pointerleave",this.handleLeave),e.removeEventListener("pointerenter",this.handleEnter),document.removeEventListener("pointermove",this.handleMove),document.removeEventListener("pointerup",this.handleUp)}},{key:"handleClick",value:function(e){var a=this;if(this.enabled){if(this.clicks++,this.clicks===2)return this.clicks=0,typeof this.doubleClickTimeout=="number"&&(clearTimeout(this.doubleClickTimeout),this.doubleClickTimeout=null),this.handleDoubleClick(e);setTimeout(function(){a.clicks=0,a.doubleClickTimeout=null},this.settings.doubleClickTimeout),this.draggedEvents<this.settings.draggedEventsTolerance&&this.emit("click",pt(e,this.container))}}},{key:"handleRightClick",value:function(e){this.enabled&&(this.settings.enableCameraMouseRotation&&e.preventDefault(),this.emit("rightClick",pt(e,this.container)))}},{key:"handleDoubleClick",value:function(e){if(this.enabled){e.preventDefault(),e.stopPropagation();var a=pt(e,this.container);if(this.emit("doubleClick",a),!a.sigmaDefaultPrevented){var i=this.renderer.getCamera(),s=i.getBoundedRatio(i.getState().ratio/this.settings.doubleClickZoomingRatio);i.animate(this.renderer.getViewportZoomedState(Ze(e,this.container),s),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}}},{key:"handleDown",value:function(e){if(!(!this.enabled||_n(e))){if(e.button===0){this.startCameraState=this.renderer.getCamera().getState();var a=Ze(e,this.container),i=a.x,s=a.y;this.lastMouseX=i,this.lastMouseY=s,this.draggedEvents=0,this.downStartTime=Date.now(),this.isMouseDown=!0}if(e.button===2&&this.settings.enableCameraMouseRotation){var o=Ze(e,this.container),l=o.x,u=o.y,d=this.container.offsetWidth/2,c=this.container.offsetHeight/2;this.startRotationAngle=Math.atan2(u-c,l-d),this.startCameraAngle=this.renderer.getCamera().getState().angle,this.isRightMouseDown=!0}this.emit("mousedown",pt(e,this.container))}}},{key:"handleUp",value:function(e){var a=this;if(!(!this.enabled||_n(e)||!this.isMouseDown&&!this.isRightMouseDown)){if(this.isRightMouseDown){this.isRightMouseDown=!1,this.startRotationAngle=null,this.startCameraAngle=null,this.emit("mouseup",pt(e,this.container));return}var i=this.renderer.getCamera();this.isMouseDown=!1,this.isPanningStage&&(this.isPanningStage=!1,this.renderer._setPanning(!1)),typeof this.movingTimeout=="number"&&(clearTimeout(this.movingTimeout),this.movingTimeout=null);var s=Ze(e,this.container),o=s.x,l=s.y,u=i.getState(),d=i.getPreviousState();this.isMoving?i.animate({x:u.x+this.settings.inertiaRatio*(u.x-d.x),y:u.y+this.settings.inertiaRatio*(u.y-d.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"}):(this.lastMouseX!==o||this.lastMouseY!==l)&&i.setState({x:u.x,y:u.y}),this.isMoving=!1,setTimeout(function(){var c=a.draggedEvents>0;a.draggedEvents=0;var h=a.renderer.getSetting("hideEdgesOnMove")||a.renderer.getSetting("hideLabelsOnMove");c&&h&&a.renderer.refresh()},0),this.emit("mouseup",pt(e,this.container)),(e.target===this.container||e.composedPath()[0]===this.container)&&this.handleClick(e)}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||_n(e))){var i=pt(e,this.container);if(this.emit("mousemovebody",i),(e.target===this.container||e.composedPath()[0]===this.container)&&this.emit("mousemove",i),this.isMouseDown&&this.draggedEvents++,!i.sigmaDefaultPrevented){if(this.isMouseDown){this.isMoving=!0,typeof this.movingTimeout=="number"&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.movingTimeout=null,a.isMoving=!1},this.settings.dragTimeout);var s=this.renderer.getCamera(),o=Ze(e,this.container),l=o.x,u=o.y,d=this.renderer.viewportToFramedGraph({x:this.lastMouseX,y:this.lastMouseY}),c=this.renderer.viewportToFramedGraph({x:l,y:u}),h=d.x-c.x,f=d.y-c.y,v=s.getState(),_=v.x+h,b=v.y+f;this.isPanningStage||(this.isPanningStage=!0,this.renderer._setPanning(!0)),s.setState({x:_,y:b}),this.lastMouseX=l,this.lastMouseY=u,e.preventDefault(),e.stopPropagation()}if(this.isRightMouseDown){var g=Ze(e,this.container),x=g.x,m=g.y,p=this.container.offsetWidth/2,y=this.container.offsetHeight/2,T=Math.atan2(m-y,x-p),E=T-this.startRotationAngle,A=this.renderer.getCamera();A.setState({angle:this.startCameraAngle+E}),e.preventDefault(),e.stopPropagation()}}}}},{key:"handleLeave",value:function(e){_n(e)||this.emit("mouseleave",pt(e,this.container))}},{key:"handleEnter",value:function(e){_n(e)||this.emit("mouseenter",pt(e,this.container))}},{key:"handleWheel",value:function(e){var a=this,i=this.renderer.getCamera();if(!(!this.enabled||!i.enabledZooming)){var s=Ch(e,this.container);if(this.emit("wheel",s),!s.sigmaDefaultPrevented){var o=this.settings.gestureTarget;if(o!=="page"){if(o==="shared"&&!e.ctrlKey&&!e.metaKey){this.renderer._showGestureHint("wheel");return}var l=Ss(e);if(l){e.preventDefault(),e.stopPropagation();var u=i.getState().ratio,d=l>0?1/this.settings.zoomingRatio:this.settings.zoomingRatio,c=i.getBoundedRatio(u*d),h=l>0?1:-1,f=Date.now();if(u!==c&&!(this.currentWheelDirection===h&&this.lastWheelTriggerTime&&f-this.lastWheelTriggerTime<this.settings.zoomDuration/5)){var v=++this.lastWheelAnimationId;i.animate(this.renderer.getViewportZoomedState(Ze(e,this.container),c),{easing:"quadraticOut",duration:this.settings.zoomDuration}).then(function(){a.lastWheelAnimationId===v&&(a.currentWheelDirection=0)}),this.currentWheelDirection=h,this.lastWheelTriggerTime=f}}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(Es),Fh=["dragTimeout","gestureTarget","inertiaDuration","inertiaRatio","doubleClickTimeout","doubleClickZoomingRatio","doubleClickZoomingDuration","tapMoveTolerance"],Nh=Fh.reduce(function(r,n){return Z(Z({},r),{},F({},n,Ea[n]))},{}),Gh=(function(r){function n(t,e){var a;return be(this,n),a=Oe(this,n,[t,e]),F(a,"enabled",!0),F(a,"isMoving",!1),F(a,"hasMoved",!1),F(a,"isPanningStage",!1),F(a,"isZoomingStage",!1),F(a,"touchMode",0),F(a,"startTouchesPositions",[]),F(a,"lastTouches",[]),F(a,"lastTap",null),F(a,"settings",Nh),a.handleStart=a.handleStart.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleMove=a.handleMove.bind(a),t.addEventListener("touchstart",a.handleStart,{capture:!1}),t.addEventListener("touchcancel",a.handleLeave,{capture:!1}),document.addEventListener("touchend",a.handleLeave,{capture:!1,passive:!1}),document.addEventListener("touchmove",a.handleMove,{capture:!1,passive:!1}),a}return Ue(n,r),ye(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("touchstart",this.handleStart),e.removeEventListener("touchcancel",this.handleLeave),document.removeEventListener("touchend",this.handleLeave),document.removeEventListener("touchmove",this.handleMove)}},{key:"getDimensions",value:function(){return{width:this.container.offsetWidth,height:this.container.offsetHeight}}},{key:"doesCapture",value:function(e){var a=this.settings.gestureTarget;return a==="graph"?!0:a==="page"?!1:e>=2}},{key:"syncStageFlags",value:function(){var e=this.touchMode===1&&this.hasMoved,a=this.touchMode===2;e!==this.isPanningStage&&(this.isPanningStage=e,this.renderer._setPanning(e)),a!==this.isZoomingStage&&(this.isZoomingStage=a,this.renderer._setZooming(a))}},{key:"handleStart",value:function(e){var a=this;if(this.enabled){var i=Jn(e.touches);if(this.touchMode=i.length,this.startCameraState=this.renderer.getCamera().getState(),this.startTouchesPositions=i.map(function(f){return Ze(f,a.container)}),this.touchMode===2){var s=ke(this.startTouchesPositions,2),o=s[0],l=o.x,u=o.y,d=s[1],c=d.x,h=d.y;this.startTouchesAngle=Math.atan2(h-u,c-l),this.startTouchesDistance=Math.sqrt(Math.pow(c-l,2)+Math.pow(h-u,2))}this.syncStageFlags(),this.emit("touchdown",xn(e,this.lastTouches,this.container)),this.lastTouches=i,this.lastTouchesPositions=this.startTouchesPositions,e.cancelable&&(this.doesCapture(e.touches.length)||this.renderer._hasNodeDrag())&&e.preventDefault()}}},{key:"handleLeave",value:function(e){if(!(!this.enabled||!this.startTouchesPositions.length)){switch(e.cancelable&&this.doesCapture(this.touchMode)&&e.preventDefault(),this.movingTimeout&&(this.isMoving=!1,clearTimeout(this.movingTimeout)),this.touchMode){case 2:if(e.touches.length===1){this.handleStart(e);break}case 1:if(this.isMoving){var a=this.renderer.getCamera(),i=a.getState(),s=a.getPreviousState();a.animate({x:i.x+this.settings.inertiaRatio*(i.x-s.x),y:i.y+this.settings.inertiaRatio*(i.y-s.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"})}this.hasMoved=!1,this.isMoving=!1,this.touchMode=0;break}if(this.syncStageFlags(),this.emit("touchup",xn(e,this.lastTouches,this.container)),!e.touches.length){var o=Ze(this.lastTouches[0],this.container),l=this.startTouchesPositions[0],u=Math.pow(o.x-l.x,2)+Math.pow(o.y-l.y,2);if(!e.touches.length&&u<Math.pow(this.settings.tapMoveTolerance,2))if(this.lastTap&&Date.now()-this.lastTap.time<this.settings.doubleClickTimeout){var d=xn(e,this.lastTouches,this.container);if(this.emit("doubletap",d),this.lastTap=null,!d.sigmaDefaultPrevented&&this.settings.gestureTarget!=="page"){var c=this.renderer.getCamera(),h=c.getBoundedRatio(c.getState().ratio/this.settings.doubleClickZoomingRatio);c.animate(this.renderer.getViewportZoomedState(o,h),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}else{var f=xn(e,this.lastTouches,this.container);this.emit("tap",f),this.lastTap={time:Date.now(),position:f.touches[0]||f.previousTouches[0]}}}this.lastTouches=Jn(e.touches),this.startTouchesPositions=[]}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||!this.startTouchesPositions.length)){var i=this.doesCapture(e.touches.length);i&&e.preventDefault();var s=Jn(e.touches),o=s.map(function(j){return Ze(j,a.container)}),l=this.lastTouches;this.lastTouches=s,this.lastTouchesPositions=o;var u=xn(e,l,this.container);if(this.emit("touchmove",u),!u.sigmaDefaultPrevented&&(this.hasMoved||(this.hasMoved=o.some(function(j,O){var V=a.startTouchesPositions[O];return V&&(j.x!==V.x||j.y!==V.y)})),!!this.hasMoved)){if(!i){this.settings.gestureTarget==="shared"&&this.renderer._showGestureHint("touch");return}this.isMoving=!0,this.syncStageFlags(),this.movingTimeout&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.isMoving=!1},this.settings.dragTimeout);var d=this.renderer.getCamera(),c=this.startCameraState,h=this.renderer.getSetting("stagePadding");switch(this.touchMode){case 1:{var f=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0]),v=f.x,_=f.y,b=this.renderer.viewportToFramedGraph(o[0]),g=b.x,x=b.y;d.setState({x:c.x+v-g,y:c.y+_-x});break}case 2:{var m={x:.5,y:.5,angle:0,ratio:1},p=o[0],y=p.x,T=p.y,E=o[1],A=E.x,D=E.y,R=Math.atan2(D-T,A-y)-this.startTouchesAngle,G=Math.hypot(D-T,A-y)/this.startTouchesDistance,k=d.getBoundedRatio(c.ratio/G);m.ratio=k,m.angle=c.angle+R;var S=this.getDimensions(),N=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0],{cameraState:c}),z=Math.min(S.width,S.height)-2*h,I=z/S.width,w=z/S.height,P=k/z,L=y-z/2/I,M=T-z/2/w,H=Go({x:L,y:M},m.angle);L=H.x,M=H.y,m.x=N.x-L*P,m.y=N.y+M*P,d.setState(m);break}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(Es),zh=(function(){function r(n,t,e,a){be(this,r),F(this,"pendingNode",null),F(this,"session",null),this.graph=n,this.viewportToGraph=t,this.setNodesState=e,this.emit=a}return ye(r,[{key:"start",value:function(t,e,a,i,s){var o=a(t),l=!1;if(this.emit("nodeDragStart",{node:t,allDraggedNodes:o,event:e,preventSigmaDefault:function(){l=!0}}),l)return!1;var u=new Map,d=$(o),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;u.set(h,{x:this.graph.getNodeAttribute(h,i),y:this.graph.getNodeAttribute(h,s)})}}catch(f){d.e(f)}finally{d.f()}return this.session={node:t,allNodes:o,startPosition:this.viewportToGraph(e),startNodePositions:u,xAttr:i,yAttr:s},this.setNodesState(o,{isDragged:!0}),!0}},{key:"applyMove",value:function(t,e){var a=this.session,i=a.allNodes,s=a.startNodePositions,o=a.startPosition,l=a.xAttr,u=a.yAttr,d=this.viewportToGraph(t),c={x:d.x-o.x,y:d.y-o.y},h=$(i),f;try{for(h.s();!(f=h.n()).done;){var v=f.value,_=s.get(v);if(!(!_||!this.graph.hasNode(v))){var b={x:_.x+c.x,y:_.y+c.y};e?this.graph.mergeNodeAttributes(v,e(b,v)):(this.graph.setNodeAttribute(v,l,b.x),this.graph.setNodeAttribute(v,u,b.y))}}}catch(g){h.e(g)}finally{h.f()}}},{key:"end",value:function(){if(this.pendingNode=null,!this.session)return null;var t=this.session,e=t.node,a=t.allNodes;return this.setNodesState(a,{isDragged:!1}),this.session=null,{node:e,allNodes:a}}},{key:"removeNode",value:function(t){t===this.pendingNode&&(this.pendingNode=null),this.session&&(this.session.node===t?(this.setNodesState(this.session.allNodes,{isDragged:!1}),this.session=null):this.session.allNodes.includes(t)&&(this.session.allNodes=this.session.allNodes.filter(function(e){return e!==t}),this.session.startNodePositions.delete(t)))}},{key:"clear",value:function(){this.pendingNode=null,this.session=null}}])})();function Pi(r,n){return r<n?"".concat(r,"\0").concat(n):"".concat(n,"\0").concat(r)}var Mh=(function(){function r(n,t){be(this,r),F(this,"groups",new Map),F(this,"edgeToGroupKey",new Map),this.graph=n,this.onGroupChanged=t}return ye(r,[{key:"getGroupKey",value:function(t){return Pi(this.graph.source(t),this.graph.target(t))}},{key:"sortGroup",value:function(t,e){var a=this,i=e.split("\0")[0];t.sort(function(s,o){var l=a.graph.source(s)===i||!a.graph.isDirected(s)?0:1,u=a.graph.source(o)===i||!a.graph.isDirected(o)?0:1;return l-u})}},{key:"register",value:function(t){var e=this.getGroupKey(t),a=this.groups.get(e);a||(a=[],this.groups.set(e,a)),a.includes(t)||a.push(t),this.edgeToGroupKey.set(t,e),a.length>1&&this.sortGroup(a,e),this.onGroupChanged(a,a.length)}},{key:"unregister",value:function(t){var e=this.edgeToGroupKey.get(t);if(e){this.edgeToGroupKey.delete(t);var a=this.groups.get(e);if(a){var i=a.indexOf(t);i!==-1&&a.splice(i,1),a.length===0?this.groups.delete(e):this.onGroupChanged(a,a.length)}}}},{key:"getGroup",value:function(t){var e,a=this.edgeToGroupKey.get(t);return a?(e=this.groups.get(a))!==null&&e!==void 0?e:[]:[]}},{key:"getSiblings",value:function(t){return this.getGroup(t).filter(function(e){return e!==t})}},{key:"rebuild",value:function(){var t=this;this.groups.clear(),this.edgeToGroupKey.clear(),this.graph.forEachEdge(function(l,u,d,c){var h=Pi(d,c),f=t.groups.get(h);f||(f=[],t.groups.set(h,f)),f.push(l),t.edgeToGroupKey.set(l,h)});var e=$(this.groups),a;try{for(e.s();!(a=e.n()).done;){var i=ke(a.value,2),s=i[0],o=i[1];o.length>1&&this.sortGroup(o,s),this.onGroupChanged(o,o.length)}}catch(l){e.e(l)}finally{e.f()}}},{key:"clear",value:function(){this.groups.clear(),this.edgeToGroupKey.clear()}}])})();function Ii(r,n){var t;if(r===!1||r==="extend"||r==="separate")return r;var e=r[n];return e!==void 0?e:(t=r.default)!==null&&t!==void 0?t:!1}function Fi(r){return r===!1?!1:r==="extend"||r==="separate"?!0:Object.values(r).some(function(n){return n==="extend"||n==="separate"})}function Ni(r){return r==="separate"?!0:r===!1||r==="extend"?!1:r.default==="separate"?!0:Object.values(r).includes("separate")}var $e={node:{parent:null,eventSuffix:"Node",payloadKey:"node",isEnabled:function(){return!0},writesPickingThisFrame:function(){return!0},setHover:function(n,t,e){return n.setNodeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.cursor},isHitValid:function(n,t){var e;return((e=n.nodeDataCache[t])===null||e===void 0?void 0:e.visibility)!=="hidden"}},edge:{parent:null,eventSuffix:"Edge",payloadKey:"edge",isEnabled:function(n){return!!n.settings.enableEdgeEvents},writesPickingThisFrame:function(n){return!!n.settings.enableEdgeEvents},setHover:function(n,t,e){return n.setEdgeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.cursor}},nodeLabel:{parent:"node",eventSuffix:"NodeLabel",payloadKey:"node",isEnabled:function(n){return Ni(n.settings.nodeLabelEvents)},writesPickingThisFrame:function(n){return Fi(n.settings.nodeLabelEvents)},setHover:function(n,t,e){return n.setNodeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=Ii(e.settings.nodeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"node",key:n.key}:n}},edgeLabel:{parent:"edge",eventSuffix:"EdgeLabel",payloadKey:"edge",isEnabled:function(n){return Ni(n.settings.edgeLabelEvents)},writesPickingThisFrame:function(n){return Fi(n.settings.edgeLabelEvents)},setHover:function(n,t,e){return n.setEdgeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=Ii(e.settings.edgeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"edge",key:n.key}:n}}},jt=["node","edge","nodeLabel","edgeLabel"];function Wh(){return{lookup:[null],idsByKind:{node:new Map,edge:new Map,nodeLabel:new Map,edgeLabel:new Map},nextId:1}}function Ot(r,n,t){var e;return(e=r.idsByKind[n].get(t))!==null&&e!==void 0?e:0}function $n(r,n){var t=$(jt),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(a===n||$e[a].parent===n){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(h){i.e(h)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(h){t.e(h)}finally{t.f()}var l=1,u=$(jt),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(c===n)break;l+=r.idsByKind[c].size}}catch(h){u.e(h)}finally{u.f()}r.nextId=l}function Gi(r,n,t){var e=r.nextId++;return r.idsByKind[n].set(t,e),r.lookup[e]={kind:n,key:t},e}function zi(r,n,t){for(var e=0,a=er(n);e<a.length;e++){var i=a[e],s=r.idsByKind[i].get(t);s!==void 0&&(r.lookup[s]=null,r.idsByKind[i].delete(t))}}function Bh(r,n){var t=$(jt),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if($e[a].parent!==null){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(y){i.e(y)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(y){t.e(y)}finally{t.f()}r.nextId=1;var l=$(jt),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;if($e[d].parent===null){var c=$(r.idsByKind[d].values()),h;try{for(c.s();!(h=c.n()).done;){var f=h.value;f>=r.nextId&&(r.nextId=f+1)}}catch(y){c.e(y)}finally{c.f()}}}}catch(y){l.e(y)}finally{l.f()}var v=$(jt),_;try{for(v.s();!(_=v.n()).done;){var b=_.value,g=$e[b];if(!(g.parent===null||!g.isEnabled(n))){var x=$(r.idsByKind[g.parent].keys()),m;try{for(x.s();!(m=x.n()).done;){var p=m.value;r.idsByKind[b].set(p,r.nextId),r.lookup[r.nextId]={kind:b,key:p},r.nextId++}}catch(y){x.e(y)}finally{x.f()}}}}catch(y){v.e(y)}finally{v.f()}}function Oh(r,n){var t=$(jt),e;try{for(t.s();!(e=t.n()).done;){var a=e.value,i=r[a],s=n[a];if(i!==s){if(i.size!==s.size)return!1;var o=$(i),l;try{for(o.s();!(l=o.n()).done;){var u=ke(l.value,2),d=u[0],c=u[1];if(s.get(d)!==c)return!1}}catch(h){o.e(h)}finally{o.f()}}}}catch(h){t.e(h)}finally{t.f()}return!0}function Mi(r,n,t){$e[n.kind].setHover(r,n.key,t)}function Uh(r,n){return $e[n.kind].getCursor(r,n.key)}function Rn(r,n){return"".concat(n).concat($e[r].eventSuffix)}function Dn(r,n){return Z(Z({},n),{},F({},$e[r.kind].payloadKey,r.key))}function jh(r,n,t){var e=$e[n.kind].resolveForVerb;return e?e(n,t,r):n}function Hh(r,n){var t=$e[n.kind].isHitValid;return t?t(r,n.key):!0}function er(r){return jt.filter(function(n){return n===r||$e[n].parent===r})}function ws(r,n,t){return n&&(n=jh(r,n,t)),n&&!Hh(r,n)&&(n=null),n}function kr(r,n,t){var e=t==="wheel"?r.stateManager.hovered:r.getHitAtPosition(n);return ws(r,e,t)}function $h(r,n){return!r||!n?r===n:r.kind===n.kind&&r.key===n.key}function As(r,n,t){var e={event:t,preventSigmaDefault:function(){return t.preventSigmaDefault()}},a=r.dragManager.session,i=a?{kind:"node",key:a.node}:ws(r,n,"enter"),s=r.stateManager,o=s.hovered;$h(o,i)||(o&&(Mi(r,o,!1),r.emit(Rn(o.kind,"leave"),Dn(o,e))),s.setHovered(i),i&&(Mi(r,i,!0),r.emit(Rn(i.kind,"enter"),Dn(i,e))),r.updateContainerCursor())}function Vh(r,n,t,e){e.handleResize=function(){return r.scheduleRefresh()},window.addEventListener("resize",e.handleResize),e.handleMove=function(i){r.hoverResolver.pointerMoved(Gt(i))},e.handleMoveBody=function(i){var s=Gt(i),o=r.dragManager;if(o.pendingNode&&!o.session){var l=r.nodeStyleAnalysis,u=l.xAttribute,d=l.yAttribute,c=r.settings;o.start(o.pendingNode,s,c.getDraggedNodes,u||"x",d||"y"),o.pendingNode=null}o.session&&(o.applyMove(s,r.settings.dragPositionToAttributes),r.emit("nodeDrag",{node:o.session.node,allDraggedNodes:o.session.allNodes,event:s}),s.preventSigmaDefault()),r.emit("moveBody",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})},e.handleLeave=function(i){var s=Gt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}};r.hoverResolver.pointerLeft(),As(r,null,s),r.emit("leaveStage",o)},e.handleEnter=function(i){var s=Gt(i);r.emit("enterStage",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})};var a=function(s){return function(o){var l=Gt(o),u={event:l,preventSigmaDefault:function(){return l.preventSigmaDefault()}},d=kr(r,l,s);if(d){r.emit(Rn(d.kind,s),Dn(d,u));return}r.emit("".concat(s,"Stage"),u)}};e.handleClick=a("click"),e.handleRightClick=a("rightClick"),e.handleDoubleClick=a("doubleClick"),e.handleWheel=a("wheel"),e.handleDown=function(i){var s=Gt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=kr(r,s,"down");if(l){l.kind==="node"&&r.settings.enableNodeDrag&&(r.dragManager.pendingNode=l.key),r.emit(Rn(l.kind,"down"),Dn(l,o));return}r.emit("downStage",o)},e.handleUp=function(i){var s=Gt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=r.dragManager.end();l&&r.emit("nodeDragEnd",Z({node:l.node,allDraggedNodes:l.allNodes},o));var u=kr(r,s,"up");if(u){r.emit(Rn(u.kind,"up"),Dn(u,o));return}r.emit("upStage",o)},n.on("mousemove",e.handleMove),n.on("mousemovebody",e.handleMoveBody),n.on("click",e.handleClick),n.on("rightClick",e.handleRightClick),n.on("doubleClick",e.handleDoubleClick),n.on("wheel",e.handleWheel),n.on("mousedown",e.handleDown),n.on("mouseup",e.handleUp),n.on("mouseleave",e.handleLeave),n.on("mouseenter",e.handleEnter),t.on("touchdown",e.handleDown),t.on("touchdown",e.handleMove),t.on("touchup",e.handleUp),t.on("touchmove",e.handleMove),t.on("tap",e.handleClick),t.on("doubletap",e.handleDoubleClick),t.on("touchmove",e.handleMoveBody)}function qh(r,n){var t=r.graph,e=new Set(["x","y","zIndex","type"]);n.eachNodeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=!s||s.some(function(l){return e.has(l)});r.refresh({partialGraph:{nodes:t.nodes()},skipIndexation:!o,schedule:!0})},n.eachEdgeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=s&&["zIndex","type"].some(function(l){return s?.includes(l)});r.refresh({partialGraph:{edges:t.edges()},skipIndexation:!o,schedule:!0})},n.addNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.updateNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.dropNodeGraphUpdate=function(a){r.removeNode(a.key),r.scheduleProcess()},n.addEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]),r.edgeGroups.register(i);var s=r.edgeGroups.getSiblings(i);r.refresh({partialGraph:{edges:[i].concat(le(s))},schedule:!0})},n.updateEdgeGraphUpdate=function(a){r.refresh({partialGraph:{edges:[a.key]},skipIndexation:!1,schedule:!0})},n.dropEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]);var s=r.edgeGroups.getSiblings(i);r.edgeGroups.unregister(i),r.removeEdge(i);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;r.addEdge(u)}}catch(d){o.e(d)}finally{o.f()}r.scheduleProcess()},n.clearEdgesGraphUpdate=function(){r.clearEdgeState(),r.clearEdgeIndices(),r.refresh({schedule:!0})},n.clearGraphUpdate=function(){r.clearEdgeState(),r.clearNodeState(),r.clearEdgeIndices(),r.clearNodeIndices(),r.refresh({schedule:!0})},t.on("nodeAdded",n.addNodeGraphUpdate),t.on("nodeDropped",n.dropNodeGraphUpdate),t.on("nodeAttributesUpdated",n.updateNodeGraphUpdate),t.on("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),t.on("edgeAdded",n.addEdgeGraphUpdate),t.on("edgeDropped",n.dropEdgeGraphUpdate),t.on("edgeAttributesUpdated",n.updateEdgeGraphUpdate),t.on("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),t.on("edgesCleared",n.clearEdgesGraphUpdate),t.on("cleared",n.clearGraphUpdate)}function Xh(r,n){r.removeListener("nodeAdded",n.addNodeGraphUpdate),r.removeListener("nodeDropped",n.dropNodeGraphUpdate),r.removeListener("nodeAttributesUpdated",n.updateNodeGraphUpdate),r.removeListener("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),r.removeListener("edgeAdded",n.addEdgeGraphUpdate),r.removeListener("edgeDropped",n.dropEdgeGraphUpdate),r.removeListener("edgeAttributesUpdated",n.updateEdgeGraphUpdate),r.removeListener("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),r.removeListener("edgesCleared",n.clearEdgesGraphUpdate),r.removeListener("cleared",n.clearGraphUpdate)}var Yh={x:.5,y:.5,angle:0,ratio:1},Kh=8,Zh=.001;function Qh(r){var n=r.coords,t=r.nodeData,e=r.dimensions,a=r.stagePadding,i=r.zoomToSizeRatioFunction,s=r.itemSizesReference,o=r.fitLabels,l=r.nodeLabelBox,u=Object.keys(n);if(!u.length)return r.extent;for(var d=i(1)||1,c=s==="positions",h=e.width,f=e.height,v=r.extent,_=0;_<Kh;_++){for(var b=ea(v),g={width:v.x[1]-v.x[0]||1,height:v.y[1]-v.y[0]||1},x=Wt(Yh,e,g,a),m=Wi(x,b({x:0,y:0}),h,f),p=Wi(x,b({x:1,y:0}),h,f),y=Math.hypot(p.x-m.x,p.y-m.y)||1,T=1/0,E=-1/0,A=1/0,D=-1/0,R=0,G=u.length;R<G;R++){var k=u[R],S=t[k],N=S.size/d*(c?y:1),z=-N,I=N,w=-N,P=N;if(o){var L=l(S,N);L&&(L.minX<z&&(z=L.minX),L.maxX>I&&(I=L.maxX),L.minY<w&&(w=L.minY),L.maxY>P&&(P=L.maxY))}var M=n[k],H=M.x,j=M.y;T=Math.min(T,H+z/y),E=Math.max(E,H+I/y),A=Math.min(A,j-P/y),D=Math.max(D,j-w/y)}var O={x:[T,E],y:[A,D]},V=Math.max(O.x[1]-O.x[0],O.y[1]-O.y[0])||1,ee=Math.max(Math.abs(O.x[0]-v.x[0]),Math.abs(O.x[1]-v.x[1]),Math.abs(O.y[0]-v.y[0]),Math.abs(O.y[1]-v.y[1]));if(v=O,ee/V<Zh)break}return v}function Wi(r,n,t,e){var a=Cn(r,n);return{x:(1+a.x)*t/2,y:(1-a.y)*e/2}}var Jh=typeof navigator<"u"&&/Mac|iP(hone|ad|od)/.test(navigator.platform),ef=1500,tf=`.sigma-gesture-hint {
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
}`;function Bi(r){var n,t,e=kn("style");e.textContent=r,document.head.appendChild(e);var a=((n=(t=e.sheet)===null||t===void 0?void 0:t.cssRules.length)!==null&&n!==void 0?n:0)>0;return e.remove(),a}var zt=null;function nf(){return zt===null&&(zt=tf,Bi("@scope {}")&&(zt=`@scope {
`.concat(zt,`
}`)),Bi("@layer sigma-gesture-hint {}")&&(zt=`@layer sigma-gesture-hint {
`.concat(zt,`
}`))),zt}var rf=(function(){function r(n){be(this,r),F(this,"hideTimeout",null),this.styleElement=kn("style"),this.styleElement.textContent=nf(),n.appendChild(this.styleElement),this.element=kn("div",{opacity:"0"},{class:"sigma-gesture-hint"}),n.appendChild(this.element)}return ye(r,[{key:"show",value:function(t,e){var a=this,i=t==="touch"?e.sharedGestureTouchMessage:Jh?e.sharedGestureAppleWheelMessage:e.sharedGestureWheelMessage;i&&(this.element.textContent=i,this.element.style.opacity="1",typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.hideTimeout=window.setTimeout(function(){a.hideTimeout=null,a.element.style.opacity="0"},ef))}},{key:"kill",value:function(){typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.styleElement.remove(),this.element.remove()}}])})(),af=(function(){function r(n){be(this,r),F(this,"readBuffer",null),F(this,"fence",null),F(this,"result",new Uint8Array(4)),F(this,"generation",0),F(this,"readGeneration",0),F(this,"lastEvent",null),F(this,"active",!1),F(this,"dirty",!1),F(this,"rafId",null),F(this,"killed",!1),this.options=n}return ye(r,[{key:"pointerMoved",value:function(t){this.lastEvent=t,this.active=!0,!this.options.isRenderPending()&&this.request()}},{key:"pointerLeft",value:function(){this.active=!1,this.dirty=!1}},{key:"frameRendered",value:function(){this.request()}},{key:"invalidate",value:function(){this.generation++}},{key:"request",value:function(){if(!(this.killed||!this.active||!this.lastEvent)){if(this.fence){this.dirty=!0;return}this.startRead()}}},{key:"startRead",value:function(){var t=this.options,e=t.gl,a=t.getFrameBuffer,i=t.getPixelRatio,s=t.getDownSizingRatio;this.readGeneration=this.generation;var o=this.lastEvent,l=zo(e,o.x,o.y,i(),s()),u=ke(l,2),d=u[0],c=u[1];this.readBuffer||(this.readBuffer=e.createBuffer()),e.bindFramebuffer(e.FRAMEBUFFER,a()),e.bindBuffer(e.PIXEL_PACK_BUFFER,this.readBuffer),e.bufferData(e.PIXEL_PACK_BUFFER,4,e.STREAM_READ),e.readPixels(d,c,1,1,e.RGBA,e.UNSIGNED_BYTE,0),e.bindBuffer(e.PIXEL_PACK_BUFFER,null),e.bindFramebuffer(e.FRAMEBUFFER,null),this.fence=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0),e.flush(),this.schedulePoll(o)}},{key:"schedulePoll",value:function(t){var e=this;this.rafId=requestAnimationFrame(function(){e.rafId=null,e.poll(t)})}},{key:"poll",value:function(t){var e=this.options,a=e.gl,i=e.onIndex;if(!(this.killed||!this.fence)){var s=a.clientWaitSync(this.fence,0,0);if(s===a.TIMEOUT_EXPIRED){this.schedulePoll(t);return}if(a.deleteSync(this.fence),this.fence=null,s!==a.WAIT_FAILED&&this.readGeneration===this.generation){a.bindBuffer(a.PIXEL_PACK_BUFFER,this.readBuffer),a.getBufferSubData(a.PIXEL_PACK_BUFFER,0,this.result),a.bindBuffer(a.PIXEL_PACK_BUFFER,null);var o=ke(this.result,4),l=o[0],u=o[1],d=o[2],c=o[3];this.active&&i(Bo(l,u,d,c),t)}this.dirty&&(this.dirty=!1,this.active&&this.lastEvent&&!this.options.isRenderPending()&&this.startRead())}}},{key:"reset",value:function(){this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null,this.fence=null,this.readBuffer=null,this.dirty=!1}},{key:"kill",value:function(){this.killed=!0,this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null;var t=this.options.gl;this.fence&&t.deleteSync(this.fence),this.fence=null,this.readBuffer&&t.deleteBuffer(this.readBuffer),this.readBuffer=null}}])})(),Oi=(function(){function r(n,t){be(this,r),this.key=n,this.size=t}return ye(r,null,[{key:"compare",value:function(t,e){return t.size>e.size?-1:t.size<e.size||t.key>e.key?1:-1}}])})(),Vn=(function(){function r(){be(this,r),F(this,"width",0),F(this,"height",0),F(this,"cellSize",0),F(this,"columns",0),F(this,"rows",0),F(this,"cells",{})}return ye(r,[{key:"resizeAndClear",value:function(t,e){this.width=t.width,this.height=t.height,this.cellSize=e,this.columns=Math.ceil(t.width/e),this.rows=Math.ceil(t.height/e),this.cells={}}},{key:"getIndex",value:function(t){var e=Math.floor(t.x/this.cellSize),a=Math.floor(t.y/this.cellSize);return a*this.columns+e}},{key:"add",value:function(t,e,a){var i=new Oi(t,e),s=this.getIndex(a),o=this.cells[s];o||(o=[],this.cells[s]=o),o.push(i)}},{key:"organize",value:function(){for(var t in this.cells){var e=this.cells[t];e.sort(Oi.compare)}}},{key:"getLabelsToDisplay",value:function(t,e,a){var i=this.cellSize*this.cellSize,s=i/t/t,o=s*e/i,l=Math.ceil(o),u=[];if(a)for(var d=Math.max(0,Math.floor(a.x1/this.cellSize)),c=Math.min(this.columns-1,Math.floor(a.x2/this.cellSize)),h=Math.max(0,Math.floor(a.y1/this.cellSize)),f=Math.min(this.rows-1,Math.floor(a.y2/this.cellSize)),v=h;v<=f;v++)for(var _=d;_<=c;_++){var b=v*this.columns+_,g=this.cells[b];if(g)for(var x=0;x<Math.min(l,g.length);x++)u.push(g[x].key)}else for(var m in this.cells)for(var p=this.cells[m],y=0;y<Math.min(l,p.length);y++)u.push(p[y].key);return u}}])})();function of(r){var n=r.graph,t=r.hoveredNode,e=r.highlightedNodes,a=r.displayedNodeLabels,i=new Set,s=new Set(e);t&&s.add(t);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;n.hasNode(u)&&n.forEachEdge(u,function(f){i.add(f)})}}catch(f){o.e(f)}finally{o.f()}var d=$(a),c;try{var h=function(){var v=c.value;if(s.has(v))return 1;n.forEachEdge(v,function(_,b,g,x){var m=g===v?x:g;a.has(m)&&i.add(_)})};for(d.s();!(c=d.n()).done;)h()}catch(f){d.e(f)}finally{d.f()}return Array.from(i)}var Kt=150,Zt=50,sf={both:0,node:1,label:2},lf={over:0,above:1,below:2,auto:3},Ui=12,uf=3,df=(function(){function r(n){be(this,r),F(this,"labelGrid",new Vn),F(this,"edgeAnchorGrid",new Vn),F(this,"displayedNodeLabels",new Set),F(this,"displayedEdgeLabels",new Set),F(this,"edgeLabelCandidates",[]),F(this,"renderedNodeLabels",new Set),F(this,"labelSizeCache",new Map),F(this,"framePassPoints",new Float32Array(0)),F(this,"labelsDirty",!0),this.internals=n}return ye(r,[{key:"resetFrame",value:function(){this.displayedNodeLabels=new Set,this.renderedNodeLabels=new Set,this.labelSizeCache.clear()}},{key:"clearEdgeLabels",value:function(){this.displayedEdgeLabels=new Set}},{key:"resetLabelGrid",value:function(){this.labelGrid=new Vn,this.edgeAnchorGrid=new Vn}},{key:"processWebGLLabels",value:function(t){for(var e,a=this.internals,i=a.labelProgram,s=a.primitives,o=a.nodeDataCache,l=(s==null||(e=s.nodes)===null||e===void 0||(e=e.label)===null||e===void 0||(e=e.font)===null||e===void 0?void 0:e.family)||"sans-serif",u=new Map,d=0,c=t.length;d<c;d++){var h=t[d],f=o[h];if(!(f.visibility==="hidden"||!f.label)){var v=f.labelFont||l,_=u.get(v);_?_.push(f.label):u.set(v,[f.label])}}var b=$(u),g;try{for(b.s();!(g=b.n()).done;){var x=ke(g.value,2),m=x[0],p=x[1],y=Rr(m),T=y.family,E=y.weight,A=y.style,D=i.registerFont(T,E,A);i.ensureGlyphsReady(p,D)}}catch(R){b.e(R)}finally{b.f()}}},{key:"measureNodeLabel",value:function(t){var e,a;if(!t.label)return{width:0,height:0,textHeight:0};var i=this.internals,s=i.labelProgram,o=i.primitives,l=(e=t.labelSize)!==null&&e!==void 0?e:14,u=t.labelFont||(o==null||(a=o.nodes)===null||a===void 0||(a=a.label)===null||a===void 0||(a=a.font)===null||a===void 0?void 0:a.family)||"sans-serif",d="".concat(t.label,"|").concat(l,"|").concat(u);if(this.labelSizeCache.has(d))return this.labelSizeCache.get(d);var c=Rr(u),h=c.family,f=c.weight,v=c.style,_=s.registerFont(h,f,v),b=s.measureLabel(t.label,l,_);return this.labelSizeCache.set(d,b),b}},{key:"nodeLabelBox",value:function(t,e){var a,i,s,o,l;if(t.visibility==="hidden"||t.labelVisibility==="hidden")return null;var u=this.measureNodeLabel(t),d=u.width,c=u.height,h=u.textHeight;if(!d)return null;var f=(a=(i=this.internals.primitives)===null||i===void 0||(i=i.nodes)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:Ln,v=e+f,_=t.labelBackgroundColor?(s=t.labelBackgroundPadding)!==null&&s!==void 0?s:vi:0,b=d/2,g=c/2,x=b+_,m=g+_,p=h/2,y=0,T=0;switch((o=t.labelPosition)!==null&&o!==void 0?o:"right"){case"left":y=-(v+b);break;case"above":T=-(v+p);break;case"below":T=v+p;break;case"over":break;default:y=v+b}var E=(l=t.labelAngle)!==null&&l!==void 0?l:0,A=Go({x:y,y:T},E),D=A.x,R=A.y,G=Math.abs(Math.cos(E)),k=Math.abs(Math.sin(E)),S=G*x+k*m,N=k*x+G*m;return{minX:D-S,maxX:D+S,minY:R-N,maxY:R+N}}},{key:"computeDisplayedNodeLabels",value:function(){var t=this.internals.getCameraState(),e=this.internals.getDimensions(),a=e.width,i=e.height,s=this.internals.viewportToFramedGraph({x:-Kt,y:-Zt}),o=this.internals.viewportToFramedGraph({x:a+Kt,y:-Zt}),l=this.internals.viewportToFramedGraph({x:-Kt,y:i+Zt}),u=this.internals.viewportToFramedGraph({x:a+Kt,y:i+Zt}),d=Math.min(s.x,o.x,l.x,u.x),c=Math.max(s.x,o.x,l.x,u.x),h=Math.min(s.y,o.y,l.y,u.y),f=Math.max(s.y,o.y,l.y,u.y),v=Wt({x:.5,y:.5,ratio:1,angle:0},{width:a,height:i},this.internals.getGraphDimensions(),this.internals.getStagePadding()),_=function(L){var M=Cn(v,L);return{x:(1+M.x)*a/2,y:(1-M.y)*i/2}},b=_({x:d,y:h}),g=_({x:c,y:h}),x=_({x:d,y:f}),m=_({x:c,y:f}),p={x1:Math.min(b.x,g.x,x.x,m.x),y1:Math.min(b.y,g.y,x.y,m.y),x2:Math.max(b.x,g.x,x.x,m.x),y2:Math.max(b.y,g.y,x.y,m.y)},y=this.internals,T=y.settings,E=y.nodeDataCache,A=y.nodesWithForcedLabels,D=this.labelGrid.getLabelsToDisplay(t.ratio,T.labelDensity,p);di(D,A);for(var R=0,G=D.length;R<G;R++){var k=D[R],S=E[k];if(!this.displayedNodeLabels.has(k)&&!(S.visibility==="hidden"||S.labelVisibility==="hidden")&&S.label&&!(S.x<d||S.x>c||S.y<h||S.y>f)){var N=this.internals.framedGraphToViewport(S),z=N.x,I=N.y,w=this.internals.scaleSize(S.size);!Bt(S)&&w<T.labelRenderedSizeThreshold||z<-Kt-w||z>a+Kt+w||I<-Zt-w||I>i+Zt+w||this.displayedNodeLabels.add(k)}}}},{key:"buildFramePassPoints",value:function(){var t=this.internals,e=t.nodeDataCache,a=t.nodeDataTexture;if(!a)return{data:this.framePassPoints,count:0};var i=this.displayedNodeLabels.size*3;this.framePassPoints.length<i&&(this.framePassPoints=new Float32Array(i));var s=this.framePassPoints,o=0,l=$(this.displayedNodeLabels),u;try{for(l.s();!(u=l.n()).done;){var d,c,h=u.value,f=e[h];if(f){var v=a.getIndex(h);v<0||(s[o*3]=v,s[o*3+1]=(d=En[f.labelPosition||Dt.labelPosition])!==null&&d!==void 0?d:0,s[o*3+2]=(c=f.labelAngle)!==null&&c!==void 0?c:0,o++)}}}catch(_){l.e(_)}finally{l.f()}return{data:s,count:o}}},{key:"renderWebGLLabels",value:function(t,e){var a=this.internals,i=a.nodeDataCache,s=a.labelProgram,o=a.primitives,l=a.nodeDataTexture,u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;if(!this.renderedNodeLabels.has(h)){var f=i[h];e&&f.labelDepth!==e||(this.renderedNodeLabels.add(h),u.push(h))}}}catch(fe){d.e(fe)}finally{d.f()}if(u.length!==0){if(this.labelsDirty){for(var v,_,b,g=0,x=0,m=u.length;x<m;x++){var p=i[u[x]];g+=p.label.length}s.reallocate(g);for(var y=14,T=(v=o==null||(_=o.nodes)===null||_===void 0||(_=_.label)===null||_===void 0?void 0:_.margin)!==null&&v!==void 0?v:Ln,E=Dt.labelPosition,A=(o==null||(b=o.nodes)===null||b===void 0||(b=b.label)===null||b===void 0||(b=b.font)===null||b===void 0?void 0:b.family)||"sans-serif",D=new Map,R=0,G=0,k=u.length;G<k;G++){var S,N,z,I,w=u[G],P=i[w],L=P.labelFont||A,M=D.get(L);if(M===void 0){var H=Rr(L),j=H.family,O=H.weight,V=H.style;M=s.registerFont(j,O,V),D.set(L,M)}var ee={text:P.label,x:P.x,y:P.y,size:(S=P.labelSize)!==null&&S!==void 0?S:y,color:P.labelColor,nodeSize:P.size,margin:T,position:(N=P.labelPosition)!==null&&N!==void 0?N:E,hidden:!1,forceLabel:Bt(P),type:"default",zIndex:(z=P.zIndex)!==null&&z!==void 0?z:0,parentType:"node",parentKey:w,fontKey:M,labelAngle:(I=P.labelAngle)!==null&&I!==void 0?I:0,nodeIndex:l.getIndex(w)},ce=s.processLabel(w,R,ee);R+=ce}s.invalidateBuffers()}s.render(t)}}},{key:"renderBackdrops",value:function(t,e){var a=this.internals,i=a.backdropProgram,s=a.nodeDataCache,o=a.nodesWithBackdrop,l=a.attachmentManager,u=a.pixelRatio,d=a.nodeDataTexture,c=[],h=$(o),f;try{for(h.s();!(f=h.n()).done;){var v,_=f.value,b=s[_];if(!(!b||b.visibility==="hidden")&&!(e&&b.depth!==e)){var g=(v=d?.getIndex(_))!==null&&v!==void 0?v:-1;g<0||c.push({key:_,nodeIndex:g})}}}catch(we){h.e(we)}finally{h.f()}if(c.length!==0){i.reallocate(c.length);for(var x=0;x<c.length;x++){var m,p,y,T,E,A,D,R,G=c[x],k=G.key,S=G.nodeIndex,N=s[k],z=this.displayedNodeLabels.has(k),I=z?this.measureNodeLabel(N):{width:0,height:0,textHeight:0},w=I.textHeight,P=I.width,L=I.height,M=0,H=0;if(z&&N.labelAttachment&&l){var j=l.getEntry(k,N.labelAttachment);if(j){var O=N.labelAttachmentPlacement||"below";if(O==="below"||O==="above"){var V=j.height/u;L+=V+Mt,P=Math.max(P,j.width/u),H=O==="below"?(V+Mt)/2:-(V+Mt)/2}else{var ee=j.width/u;P+=ee+Mt,L=Math.max(L,j.height/u),M=O==="right"?(ee+Mt)/2:-(ee+Mt)/2}}}var ce=N.backdropColor?Ut(N.backdropColor):[255,255,255,255],fe=N.backdropShadowColor?Ut(N.backdropShadowColor):[0,0,0,128],pe=ce.map(function(we){return we/255}),De=fe.map(function(we){return we/255}),ue=(m=N.backdropShadowBlur)!==null&&m!==void 0?m:12,U=(p=N.backdropPadding)!==null&&p!==void 0?p:6,Q=N.backdropBorderColor?Ut(N.backdropBorderColor):[0,0,0,0],ae=Q.map(function(we){return we/255}),q=(y=N.backdropBorderWidth)!==null&&y!==void 0?y:0,X=(T=N.backdropCornerRadius)!==null&&T!==void 0?T:0,B=(E=N.backdropLabelPadding)!==null&&E!==void 0?E:-1,xe=B<0?U:B,Ne=(A=sf[(D=N.backdropArea)!==null&&D!==void 0?D:"both"])!==null&&A!==void 0?A:0,Ee={key:k,nodeIndex:S,label:N.label,labelWidth:P,labelHeight:L,textHeight:w,type:"default",position:N.labelPosition||Dt.labelPosition,labelAngle:(R=N.labelAngle)!==null&&R!==void 0?R:0,backdropColor:pe,backdropShadowColor:De,backdropShadowBlur:ue,backdropPadding:U,backdropBorderColor:ae,backdropBorderWidth:q,backdropCornerRadius:X,backdropLabelPadding:xe,backdropArea:Ne,labelBoxOffset:[M,H]};i.processBackdrop(x,Ee)}i.invalidateBuffers(),i.render(t)}}},{key:"renderLabelBackgrounds",value:function(t,e){var a=this.internals,i=a.labelBackgroundProgram,s=a.nodeDataCache,o=a.nodeDataTexture,l=$e.nodeLabel.writesPickingThisFrame(this.internals),u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,f=s[h];!f||f.visibility==="hidden"||e&&f.labelDepth!==e||!l&&!f.labelBackgroundColor||u.push(h)}}catch(S){d.e(S)}finally{d.f()}if(u.length!==0){i.reallocate(u.length);for(var v=0;v<u.length;v++){var _,b,g,x,m=u[v],p=s[m],y=(_=o?.getIndex(m))!==null&&_!==void 0?_:-1;if(!(y<0)){var T=this.measureNodeLabel(p),E=T.width,A=T.height,D=T.textHeight,R=Ot(this.internals.pickingState,"nodeLabel",m)||Ot(this.internals.pickingState,"node",m),G=p.labelBackgroundColor?vt(p.labelBackgroundColor):vt("transparent"),k={nodeIndex:y,id:rr(R),color:G,labelWidth:E,labelHeight:A,textHeight:D,positionMode:(b=En[p.labelPosition||Dt.labelPosition])!==null&&b!==void 0?b:0,labelAngle:(g=p.labelAngle)!==null&&g!==void 0?g:0,padding:(x=p.labelBackgroundPadding)!==null&&x!==void 0?x:vi};i.processLabelBackground(v,k)}}i.invalidateBuffers(),i.render(t)}}},{key:"cacheAttachments",value:function(t){var e=this.internals,a=e.attachmentManager,i=e.pixelRatio,s=e.nodeDataCache,o=e.nodesWithBackdrop,l=e.graph;if(a){var u=$(o),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(this.displayedNodeLabels.has(c)){var h=s[c];if(!(!h||h.visibility==="hidden")&&!(t&&h.depth!==t)&&h.labelAttachment){var f=l.getNodeAttributes(c),v=this.measureNodeLabel(h),_=v.width,b=v.height,g={node:c,attributes:f,pixelRatio:i,labelWidth:_,labelHeight:b};a.renderAttachment(c,h.labelAttachment,g)}}}}catch(x){u.e(x)}finally{u.f()}a.regenerateAtlas()}}},{key:"renderAttachments",value:function(t,e){var a=this.internals,i=a.attachmentManager,s=a.attachmentProgram,o=a.nodeDataCache,l=a.nodesWithBackdrop,u=a.pixelRatio,d=a.nodeDataTexture;if(!(!i||!s)){var c=0;s.reallocateAttachments(l.size);var h=$(l),f;try{for(h.s();!(f=h.n()).done;){var v,_,b,g,x=f.value;if(this.displayedNodeLabels.has(x)){var m=o[x];if(!(!m||m.visibility==="hidden")&&!(e&&m.labelDepth!==e)&&m.labelAttachment){var p=i.getEntry(x,m.labelAttachment);if(p){var y=(v=d?.getIndex(x))!==null&&v!==void 0?v:-1;if(!(y<0)){var T=this.measureNodeLabel(m),E=T.width,A=T.height,D=T.textHeight,R=(_=Md[m.labelAttachmentPlacement||"below"])!==null&&_!==void 0?_:0;s.processAttachment(c,{nodeIndex:y,atlasX:p.x,atlasY:p.y,atlasW:p.width,atlasH:p.height,attachWidth:p.width/u,attachHeight:p.height/u,positionMode:(b=En[m.labelPosition||Dt.labelPosition])!==null&&b!==void 0?b:0,attachmentPlacement:R,labelWidth:E,labelHeight:A,textHeight:D,labelAngle:(g=m.labelAngle)!==null&&g!==void 0?g:0}),c++}}}}}}catch(G){h.e(G)}finally{h.f()}c!==0&&(s.reallocateAttachments(c),i.bindTexture(Pa),s.invalidateBuffers(),s.render(t))}}},{key:"computeDisplayedEdgeLabels",value:function(){var t=this.internals,e=t.graph,a=t.stateManager,i=t.settings,s=t.edgesWithForcedLabels,o=a.getHighlightedNodes(),l=i.edgeLabelAnchors==="allNodes"?new Set(this.edgeAnchorGrid.getLabelsToDisplay(this.internals.getCameraState().ratio,i.labelDensity)):this.displayedNodeLabels,u=a.hovered,d=of({graph:e,hoveredNode:u?.kind==="node"?u.key:null,displayedNodeLabels:l,highlightedNodes:o});di(d,s),this.edgeLabelCandidates=d,this.displayedEdgeLabels=new Set}},{key:"filterEdgeLabelsForDepth",value:function(t){for(var e=this.internals,a=e.graph,i=e.nodeDataCache,s=e.edgeDataCache,o=[],l=new Set,u=0,d=this.edgeLabelCandidates.length;u<d;u++){var c=this.edgeLabelCandidates[u];if(!l.has(c)){l.add(c);var h=a.extremities(c),f=i[h[0]],v=i[h[1]],_=s[c];!_||!f||!v||_.visibility==="hidden"||_.labelVisibility==="hidden"||f.visibility==="hidden"||v.visibility==="hidden"||t&&_.labelDepth!==t||_.label&&o.push(c)}}return o}},{key:"renderEdgeLabels",value:function(t,e){var a=this.internals,i=a.graph,s=a.nodeDataCache,o=a.edgeDataCache,l=a.primitives,u=a.edgeLabelProgram,d=a.nodeDataTexture,c=a.edgeDataTexture;if(u){var h=this.filterEdgeLabelsForDepth(e),f=$(h),v;try{for(f.s();!(v=f.n()).done;){var _=v.value;this.displayedEdgeLabels.add(_)}}catch(ee){f.e(ee)}finally{f.f()}if(h.length!==0){if(this.labelsDirty){var b,g,x=0,m=$(h),p;try{for(m.s();!(p=m.n()).done;){var y=p.value;x+=o[y].label.length}}catch(ee){m.e(ee)}finally{m.f()}u.reallocate(x);var T=(b=l==null||(g=l.edges)===null||g===void 0||(g=g.label)===null||g===void 0?void 0:g.margin)!==null&&b!==void 0?b:5,E="over",A=0,D=$(h),R;try{for(D.s();!(R=D.n()).done;){var G,k,S=R.value,N=i.extremities(S),z=N[0],I=N[1],w=s[z],P=s[I],L=o[S],M=d.getIndex(z),H=d.getIndex(I),j=c.getIndex(S),O={text:L.label,x:(w.x+P.x)/2,y:(w.y+P.y)/2,size:Ui,color:L.labelColor,nodeSize:0,nodeIndex:-1,margin:T,position:(G=L.labelPosition)!==null&&G!==void 0?G:E,hidden:!1,forceLabel:Bt(L),type:"default",zIndex:(k=L.zIndex)!==null&&k!==void 0?k:0,parentType:"edge",parentKey:S,fontKey:"",labelAngle:0,sourceX:w.x,sourceY:w.y,targetX:P.x,targetY:P.y,sourceSize:w.size,targetSize:P.size,sourceShape:w.shape||"circle",targetShape:P.shape||"circle",edgeSize:L.size,offset:0,edgeAttributes:L,sourceNodeIndex:M,targetNodeIndex:H,edgeIndex:j},V=u.processEdgeLabel(S,A,O);A+=V}}catch(ee){D.e(ee)}finally{D.f()}u.invalidateBuffers()}u.render(t)}}}},{key:"renderEdgeLabelBackgrounds",value:function(t,e){var a,i,s=this.internals,o=s.edgeLabelBackgroundProgram,l=s.edgeLabelProgram,u=s.edgeDataCache,d=s.primitives,c=s.edgeDataTexture;if(!(!c||!l||!o)){var h=$e.edgeLabel.writesPickingThisFrame(this.internals),f=(a=d==null||(i=d.edges)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:5,v="over",_=this.filterEdgeLabelsForDepth(e),b=[],g=$(_),x;try{for(g.s();!(x=g.n()).done;){var m=x.value;!h&&!u[m].labelBackgroundColor||b.push(m)}}catch(w){g.e(w)}finally{g.f()}if(b.length!==0){o.reallocate(b.length);for(var p=0;p<b.length;p++){var y,T,E,A=b[p],D=u[A],R=D.label,G=l.measureLabelAtlasWidth(R),k=(y=D.labelPosition)!==null&&y!==void 0?y:v,S=typeof k=="string"&&(T=lf[k])!==null&&T!==void 0?T:0,N=Ot(this.internals.pickingState,"edgeLabel",A)||Ot(this.internals.pickingState,"edge",A),z=D.labelBackgroundColor?vt(D.labelBackgroundColor):vt("transparent"),I={edgeIndex:c.getIndex(A),baseFontSize:Ui,totalTextWidth:G,positionMode:S,margin:f,padding:(E=D.labelBackgroundPadding)!==null&&E!==void 0?E:uf,color:z,id:rr(N),edgeAttributes:D};o.processEdgeLabelBackground(p,A,I)}o.invalidateBuffers(),o.render(t)}}}}])})(),cf=(function(){function r(n,t,e,a){be(this,r),F(this,"nodeStates",new Map),F(this,"edgeStates",new Map),F(this,"hovered",null),F(this,"dirtyNodes",new Set),F(this,"dirtyEdges",new Set),F(this,"graphStateChanged",!1),F(this,"graphStateFlagsDirty",!1),this.scheduleRefresh=n,this.customNodeStateDefaults=t,this.customEdgeStateDefaults=e,this.customGraphStateDefaults=a,this.graphState=ni(a)}return ye(r,[{key:"getNodeState",value:function(t){t=""+t;var e=this.nodeStates.get(t);return e||(e=ed(this.customNodeStateDefaults),this.nodeStates.set(t,e)),e}},{key:"getEdgeState",value:function(t){t=""+t;var e=this.edgeStates.get(t);return e||(e=td(this.customEdgeStateDefaults),this.edgeStates.set(t,e)),e}},{key:"getGraphState",value:function(){return this.flushGraphStateFlags(),this.graphState}},{key:"getHighlightedNodes",value:function(){var t=new Set,e=$(this.nodeStates),a;try{for(e.s();!(a=e.n()).done;){var i=ke(a.value,2),s=i[0],o=i[1];o.isHighlighted&&t.add(s)}}catch(l){e.e(l)}finally{e.f()}return t}},{key:"setNodeState",value:function(t,e){t=""+t;var a=this.getNodeState(t);if(mn(a,e)){var i=Z(Z({},a),e);this.nodeStates.set(t,i),this.dirtyNodes.add(t),this.updateHoveredNodeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setEdgeState",value:function(t,e){t=""+t;var a=this.getEdgeState(t);if(mn(a,e)){var i=Z(Z({},a),e);this.edgeStates.set(t,i),this.dirtyEdges.add(t),this.updateHoveredEdgeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setGraphState",value:function(t){if(mn(this.graphState,t)){var e=Z(Z({},this.graphState),t);e.isIdle=!e.isPanning&&!e.isZooming&&!e.isDragging,this.graphState=e,this.graphStateChanged=!0,this.scheduleRefresh()}}},{key:"setNodesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getNodeState(o);if(mn(l,e)){var u=Z(Z({},l),e);this.nodeStates.set(o,u),this.dirtyNodes.add(o),this.updateHoveredNodeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"setEdgesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getEdgeState(o);if(mn(l,e)){var u=Z(Z({},l),e);this.edgeStates.set(o,u),this.dirtyEdges.add(o),this.updateHoveredEdgeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"markNodesDirty",value:function(t){var e=$(t),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;this.dirtyNodes.add(i)}}catch(s){e.e(s)}finally{e.f()}this.scheduleRefresh()}},{key:"removeNode",value:function(t){this.nodeStates.delete(t),this.dirtyNodes.delete(t),this.clearHoveredFor("node",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"removeEdge",value:function(t){this.edgeStates.delete(t),this.dirtyEdges.delete(t),this.clearHoveredFor("edge",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"pruneNodes",value:function(t){var e=$(this.nodeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeNode(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"pruneEdges",value:function(t){var e=$(this.edgeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeEdge(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"clearNodes",value:function(){this.nodeStates.clear(),this.dirtyNodes.clear(),this.clearHoveredForKinds(er("node")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"clearEdges",value:function(){this.edgeStates.clear(),this.dirtyEdges.clear(),this.clearHoveredForKinds(er("edge")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"resetGraphState",value:function(){this.graphState=ni(this.customGraphStateDefaults),this.graphStateChanged=!1,this.graphStateFlagsDirty=!1}},{key:"clearDirtyTracking",value:function(){this.dirtyNodes.clear(),this.dirtyEdges.clear(),this.graphStateChanged=!1}},{key:"setHovered",value:function(t){this.hovered=t}},{key:"clearHoveredFor",value:function(t,e){this.hovered&&this.hovered.key===e&&er(t).includes(this.hovered.kind)&&(this.hovered=null)}},{key:"clearHoveredForKinds",value:function(t){this.hovered&&t.includes(this.hovered.kind)&&(this.hovered=null)}},{key:"updateGraphStateFromNodes",value:function(){var t,e=!1,a=!1,i=!1,s=$(this.nodeStates),o;try{for(s.s();!(o=s.n()).done;){var l=ke(o.value,2),u=l[1];if(u.isHovered&&(e=!0),u.isHighlighted&&(a=!0),u.isDragged&&(i=!0),e&&a&&i)break}}catch(c){s.e(c)}finally{s.f()}!e&&((t=this.hovered)===null||t===void 0?void 0:t.kind)==="edge"&&(e=!0);var d=!this.graphState.isPanning&&!this.graphState.isZooming&&!i;(this.graphState.hasHovered!==e||this.graphState.hasHighlighted!==a||this.graphState.isDragging!==i||this.graphState.isIdle!==d)&&(this.graphStateChanged=!0),this.graphState=Z(Z({},this.graphState),{},{hasHovered:e,hasHighlighted:a,isDragging:i,isIdle:d})}},{key:"updateGraphStateFromEdges",value:function(){var t,e=((t=this.hovered)===null||t===void 0?void 0:t.kind)==="node";if(!e){var a=$(this.edgeStates),i;try{for(a.s();!(i=a.n()).done;){var s=ke(i.value,2),o=s[1];if(o.isHovered){e=!0;break}}}catch(l){a.e(l)}finally{a.f()}}this.graphState.hasHovered!==e&&(this.graphStateChanged=!0),this.graphState=Z(Z({},this.graphState),{},{hasHovered:e})}},{key:"flushGraphStateFlags",value:function(){this.graphStateFlagsDirty&&(this.updateGraphStateFromNodes(),this.updateGraphStateFromEdges(),this.graphStateFlagsDirty=!1)}},{key:"updateHoveredNodeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="node"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getNodeState(o);this.nodeStates.set(o,Z(Z({},l),{},{isHovered:!1})),this.dirtyNodes.add(o)}this.hovered={kind:"node",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="node"&&this.hovered.key===t&&(this.hovered=null)}},{key:"updateHoveredEdgeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="edge"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getEdgeState(o);this.edgeStates.set(o,Z(Z({},l),{},{isHovered:!1})),this.dirtyEdges.add(o)}this.hovered={kind:"edge",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="edge"&&this.hovered.key===t&&(this.hovered=null)}}])})(),ji=1,Hi=2,$i=3,Vi=4,hf=(function(r){function n(t,e){var a,i,s,o,l,u=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};be(this,n),l=Oe(this,n),F(l,"nodeReducer",null),F(l,"edgeReducer",null),F(l,"stageCanvas",null),F(l,"mouseLayer",null),F(l,"gestureHint",null),F(l,"extraElements",{}),F(l,"webGLContext",null),F(l,"pickingFrameBuffer",null),F(l,"pickingTexture",null),F(l,"pickingDepthBuffer",null),F(l,"activeListeners",{}),F(l,"nodeVariableEntries",[]),F(l,"edgeVariableEntries",[]),F(l,"edgePathsByName",new Map),F(l,"nodeProgramIndex",{}),F(l,"edgeProgramIndex",{}),F(l,"edgeTextureIndexCache",{}),F(l,"nodeGraphCoords",{}),F(l,"nodeExtent",{x:[0,1],y:[0,1]}),F(l,"matrix",ut()),F(l,"invMatrix",ut()),F(l,"correctionRatio",1),F(l,"frameId",0),F(l,"customBBox",null),F(l,"gpuTimerExt",void 0),F(l,"activeGpuTimerQuery",null),F(l,"pendingGpuTimerQueries",[]),F(l,"normalizationFunction",ea({x:[0,1],y:[0,1]})),F(l,"graphToViewportRatio",1),F(l,"pickingState",Wh()),F(l,"prevNodeVisibilities",{}),F(l,"width",0),F(l,"height",0),F(l,"autoRescaleFrozen",!1),F(l,"stylesDeclaration",null),F(l,"resolvedStageStyle",{}),F(l,"renderFrame",null),F(l,"contextLost",!1),F(l,"pendingProcess","full"),F(l,"needToRefreshState",!1),F(l,"checkEdgesEventsFrame",null),F(l,"edgeStyleAnalysis",{dependency:"static",xAttribute:null,yAttribute:null}),F(l,"depthLayers",le(Jr)),F(l,"customLayerPrograms",new Map),F(l,"nodeShapeSlug",null),F(l,"sdfAtlas",null),F(l,"depthRanges",{nodes:{},edges:{}}),F(l,"nodeBaseDepth",{}),F(l,"edgeBaseDepth",{});var d=u.primitives,c=u.styles,h=u.settings,f=h===void 0?{}:h,v=u.nodeReducer,_=u.edgeReducer,b=u.customNodeState,g=u.customEdgeState,x=u.customGraphState;l.stateManager=new cf(function(){return l.scheduleStateRefresh()},b,g,x);var m=d??cd;l.stylesDeclaration=c?{nodes:(a=c.nodes)!==null&&a!==void 0?a:Tr.nodes,edges:(i=c.edges)!==null&&i!==void 0?i:Tr.edges,stage:c.stage}:Tr,l.nodeReducer=v??null,l.edgeReducer=_??null;var p=ai(l.stylesDeclaration.nodes);l.nodeReducer&&(p.dependency="graph-state"),l.edgeStyleAnalysis=ai(l.stylesDeclaration.edges),l.edgeReducer&&(l.edgeStyleAnalysis.dependency="graph-state"),l.stylesDeclaration.stage&&(l.resolvedStageStyle=ui(l.stylesDeclaration.stage,l.stateManager.graphState));var y=bd(f);if(Ar(y),y.enableNodeDrag){var T=p.xAttribute,E=p.yAttribute;if((!T||!E)&&!y.dragPositionToAttributes)throw new Error('Sigma: `enableNodeDrag` is true but position attribute names could not be inferred from styles. Either use attribute bindings for x/y in your node styles (e.g. `x: { attribute: "x" }`), or provide a `dragPositionToAttributes` setting.')}if(md(t),!(e instanceof HTMLElement))throw new Error("Sigma: container should be an html element.");l.container=e,l.edgeGroups=new Mh(t,function(P,L){for(var M=0;M<P.length;M++){var H=l.stateManager.getEdgeState(P[M]);H.parallelIndex=M,H.parallelCount=L}});var A=new zh(t,l.viewportToGraph.bind(l),l.setNodesState.bind(l),function(P,L){return l.emit(P,L)});if(l.depthLayers=(s=m.depthLayers)!==null&&s!==void 0?s:le(Jr),!(c!=null&&c.nodes)&&!Zr.every(function(P){return l.depthLayers.includes(P)}))throw new Error("Sigma: depthLayers must include ".concat(Zr.join(", ")," for the built-in node styles."));if(!(c!=null&&c.edges)&&!Qr.every(function(P){return l.depthLayers.includes(P)}))throw new Error("Sigma: depthLayers must include ".concat(Qr.join(", ")," for the built-in edge styles."));l.itemBuckets={nodes:new Ri(l.depthLayers),edges:new Ri(l.depthLayers)},l.initWebGLContext(),l.mouseLayer=kn("div",{position:"absolute",touchAction:"none",userSelect:"none"},{class:"sigma-mouse"}),l.container.appendChild(l.mouseLayer),l.resolvedStageStyle.background&&(l.container.style.backgroundColor=l.resolvedStageStyle.background),l.resolvedStageStyle.cursor&&(l.container.style.cursor=l.resolvedStageStyle.cursor);var D=new Th(l.webGLContext),R=new Di(l.webGLContext,{channels:1}),G=new wh(l.webGLContext),k=new Di(l.webGLContext,{channels:4}),S=l.webGLContext,N=new af({gl:S,getFrameBuffer:function(){return l.pickingFrameBuffer},getPixelRatio:function(){return l.internals.pixelRatio},getDownSizingRatio:function(){return l.internals.settings.pickingDownSizingRatio},isRenderPending:function(){return l.renderFrame!==null},onIndex:function(L,M){var H;return As(l.internals,(H=l.pickingState.lookup[L])!==null&&H!==void 0?H:null,M)}}),z=l.initPrograms(m,y),I=m==null||(o=m.nodes)===null||o===void 0?void 0:o.labelAttachments,w=null;return I&&Object.keys(I).length>0&&(w=new _h(S,I,function(){return l.scheduleRender()})),l.internals=Z(Z({nodeDataCache:{},edgeDataCache:{},nodesWithForcedLabels:new Set,nodesWithBackdrop:new Set,edgesWithForcedLabels:new Set,settings:y,primitives:m,pixelRatio:ta(),graph:t,stateManager:l.stateManager,dragManager:A,hoverResolver:N,nodeStyleAnalysis:p,pickingState:l.pickingState},z),{},{attachmentManager:w,nodeDataTexture:D,nodeFrameTexture:R,edgeDataTexture:G,edgeFrameTexture:k,getDimensions:function(){return l.getDimensions()},getGraphDimensions:function(){return l.getGraphDimensions()},getStagePadding:function(){return l.getStagePadding()},getCameraState:function(){return l.camera.getState()},getHitAtPosition:function(L){return l.getHitAtPosition(L)},setNodeState:function(L,M){return l.setNodeState(L,M)},setEdgeState:function(L,M){return l.setEdgeState(L,M)},updateContainerCursor:function(){return l.updateContainerCursor()},scheduleRefresh:function(){return l.scheduleRefresh()},viewportToFramedGraph:function(L){return l.viewportToFramedGraph(L)},viewportToGraph:function(L){return l.viewportToGraph(L)},framedGraphToViewport:function(L){return l.framedGraphToViewport(L)},scaleSize:function(L){return l.scaleSize(L)},emit:function(L,M){return l.emit(L,M)}}),l.labelRenderer=new df(l.internals),l.resize(),l.initializeWebGLLabels(),l.camera=new Li,l.bindCameraHandlers(),l.mouseCaptor=new Ih(l.mouseLayer,l),l.mouseCaptor.setSettings(l.internals.settings),l.touchCaptor=new Gh(l.mouseLayer,l),l.touchCaptor.setSettings(l.internals.settings),l.bindEventHandlers(),l.bindGraphHandlers(),l.handleSettingsUpdate(),l.refresh(),l}return Ue(n,r),ye(n,[{key:"initializeWebGLLabels",value:function(){this.sdfAtlas=new nn,this.sdfAtlas.registerFont({family:"sans-serif",weight:"normal",style:"normal"})}},{key:"resetWebGLTexture",value:function(){var e=this.webGLContext;if(!this.pickingFrameBuffer)return this;var a=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),i=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);e.bindFramebuffer(e.FRAMEBUFFER,this.pickingFrameBuffer),this.pickingTexture&&e.deleteTexture(this.pickingTexture);var s=e.createTexture();s&&(e.bindTexture(e.TEXTURE_2D,s),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,a,i,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,s,0),this.pickingTexture=s),this.pickingDepthBuffer&&e.deleteRenderbuffer(this.pickingDepthBuffer);var o=e.createRenderbuffer();return o&&(e.bindRenderbuffer(e.RENDERBUFFER,o),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,a,i),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,o),this.pickingDepthBuffer=o),e.bindFramebuffer(e.FRAMEBUFFER,null),this}},{key:"bindCameraHandlers",value:function(){var e=this;return this.activeListeners.camera=function(){e.refreshMatrices(),e.labelRenderer.labelsDirty=!0,e.scheduleRender()},this.activeListeners.cameraAnimationStart=function(a){var i=a.from,s=a.to;i.ratio!==s.ratio&&e.stateManager.setGraphState({isZooming:!0})},this.activeListeners.cameraAnimationEnd=function(){e.stateManager.setGraphState({isZooming:!1})},this.camera.on("updated",this.activeListeners.camera),this.camera.on("animationStart",this.activeListeners.cameraAnimationStart),this.camera.on("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"unbindCameraHandlers",value:function(){return this.camera.removeListener("updated",this.activeListeners.camera),this.camera.removeListener("animationStart",this.activeListeners.cameraAnimationStart),this.camera.removeListener("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"getHitAtPosition",value:function(e){var a;if(this.contextLost)return null;var i=this.webGLContext;i.bindFramebuffer(i.FRAMEBUFFER,this.pickingFrameBuffer);var s=Cu(i,this.pickingFrameBuffer,e.x,e.y,this.internals.pixelRatio,this.internals.settings.pickingDownSizingRatio),o=Bo.apply(void 0,le(s));return(a=this.pickingState.lookup[o])!==null&&a!==void 0?a:null}},{key:"bindEventHandlers",value:function(){return Vh(this.internals,this.mouseCaptor,this.touchCaptor,this.activeListeners),this}},{key:"bindGraphHandlers",value:function(){var e=this;return qh({graph:this.internals.graph,edgeGroups:this.edgeGroups,updateNode:this.updateNode.bind(this),removeNode:this.removeNode.bind(this),addEdge:this.addEdge.bind(this),updateEdge:this.updateEdge.bind(this),removeEdge:this.removeEdge.bind(this),clearEdgeState:this.clearEdgeState.bind(this),clearNodeState:this.clearNodeState.bind(this),clearEdgeIndices:this.clearEdgeIndices.bind(this),clearNodeIndices:this.clearNodeIndices.bind(this),refresh:this.refresh.bind(this),scheduleProcess:function(){e.pendingProcess="full",e.scheduleRender()},markNodesDirty:function(i){e.internals.nodeStyleAnalysis.dependency==="graph-state"&&e.stateManager.markNodesDirty(i)}},this.activeListeners),this}},{key:"unbindGraphHandlers",value:function(){Xh(this.internals.graph,this.activeListeners)}},{key:"getNodeShapeId",value:function(e){return this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&e.shape&&e.shape in this.internals.nodeShapeMap?this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[e.shape]]:Qn(e.shape||"circle")}},{key:"processNodes",value:function(){var e=this,a=this.internals.graph,i=this.internals.settings,s=this.getDimensions(),o=i.autoRescale,l=i.autoRescaleContent,u=this.nodeExtent;if(o===!1){var d=s.width,c=s.height;u={x:[-d/2,d/2],y:[-c/2,c/2]}}else(o!=="once"||!this.autoRescaleFrozen)&&(u=this.computeNodeExtent(),l!=="positions"&&!this.customBBox&&(u=Qh({extent:u,coords:this.nodeGraphCoords,nodeData:this.internals.nodeDataCache,dimensions:s,stagePadding:this.getStagePadding(),zoomToSizeRatioFunction:i.zoomToSizeRatioFunction,itemSizesReference:i.itemSizesReference,fitLabels:l==="labels",nodeLabelBox:function(H,j){return e.labelRenderer.nodeLabelBox(H,j)}})),o==="once"&&(this.autoRescaleFrozen=!0));this.nodeExtent=u,this.normalizationFunction=ea(this.customBBox||this.nodeExtent);var h=new Li,f=Wt(h.getState(),s,this.getGraphDimensions(),this.getStagePadding());this.labelRenderer.labelGrid.resizeAndClear(s,i.labelGridCellSize),this.labelRenderer.edgeAnchorGrid.resizeAndClear(s,i.labelGridCellSize);var v=i.renderEdgeLabels&&i.edgeLabelAnchors==="allNodes",_=!1;$n(this.pickingState,"node");for(var b=a.nodes(),g=0,x=b.length;g<x;g++){var m=b[g],p=this.internals.nodeDataCache[m],y=this.nodeGraphCoords[m];p.x=y.x,p.y=y.y,this.normalizationFunction.applyTo(p),p.visibility!==this.prevNodeVisibilities[m]&&(_=!0),typeof p.label=="string"&&p.visibility!=="hidden"&&p.labelVisibility!=="hidden"&&this.labelRenderer.labelGrid.add(m,p.size,this.framedGraphToViewport(p,{matrix:f})),v&&p.visibility!=="hidden"&&this.labelRenderer.edgeAnchorGrid.add(m,p.size,this.framedGraphToViewport(p,{matrix:f}))}this.labelRenderer.labelGrid.organize(),this.labelRenderer.edgeAnchorGrid.organize(),this.nodeProgram.reallocate(b.length);var T=0;this.depthRanges.nodes={},this.nodeBaseDepth={};var E=this.internals.nodeDataCache,A=$(this.depthLayers),D;try{for(A.s();!(D=A.n()).done;){var R=D.value,G=this.itemBuckets.nodes.getSorted(R,function(M){return E[M].zIndex});if(G.length!==0){this.depthRanges.nodes[R]=[{offset:T,count:G.length}];var k=$(G),S;try{for(k.s();!(S=k.n()).done;){var N=S.value;this.nodeBaseDepth[N]=R,Gi(this.pickingState,"node",N),this.addNodeToProgram(N,T++)}}catch(M){k.e(M)}finally{k.f()}}}}catch(M){A.e(M)}finally{A.f()}this.nodeProgram.invalidateBuffers();for(var z=0,I=b.length;z<I;z++)this.prevNodeVisibilities[b[z]]=this.internals.nodeDataCache[b[z]].visibility;this.labelRenderer.processWebGLLabels(b);var w=$(this.customLayerPrograms.values()),P;try{for(w.s();!(P=w.n()).done;){var L=P.value.program;L.cacheData&&L.cacheData()}}catch(M){w.e(M)}finally{w.f()}return _}},{key:"processEdges",value:function(){var e=this.internals.graph,a=e.edges();this.edgeProgram.reallocate(a.length);var i=0;$n(this.pickingState,"edge"),this.depthRanges.edges={},this.edgeBaseDepth={};var s=this.internals.edgeDataCache,o=$(this.depthLayers),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=this.itemBuckets.edges.getSorted(u,function(v){return s[v].zIndex});if(d.length!==0){this.depthRanges.edges[u]=[{offset:i,count:d.length}];var c=$(d),h;try{for(c.s();!(h=c.n()).done;){var f=h.value;this.edgeBaseDepth[f]=u,Gi(this.pickingState,"edge",f),this.addEdgeToProgram(f,i++)}}catch(v){c.e(v)}finally{c.f()}}}}catch(v){o.e(v)}finally{o.f()}this.edgeProgram.invalidateBuffers()}},{key:"updateNodeDepthRanges",value:function(e,a,i){var s=this.nodeProgramIndex[e];s!==void 0&&(fi(this.depthRanges.nodes,a,s),gi(this.depthRanges.nodes,i,s))}},{key:"updateEdgeDepthRanges",value:function(e,a,i){var s=this.edgeProgramIndex[e];s!==void 0&&(fi(this.depthRanges.edges,a,s),gi(this.depthRanges.edges,i,s))}},{key:"handleSettingsUpdate",value:function(){var e=this,a=this.internals.settings;return this.camera.minRatio=a.minCameraRatio,this.camera.maxRatio=a.maxCameraRatio,this.camera.enabledZooming=a.enableCameraZooming,this.camera.enabledPanning=a.enableCameraPanning,this.camera.enabledRotation=a.enableCameraRotation,a.cameraPanBoundaries?this.camera.constrainState=function(i){return e.cleanCameraState(i,a.cameraPanBoundaries&&Se(a.cameraPanBoundaries)==="object"?a.cameraPanBoundaries:{})}:this.camera.constrainState=null,this.camera.setState(this.camera.getState()),this.mouseLayer.style.touchAction=a.gestureTarget==="graph"?"none":a.gestureTarget==="shared"?"pan-x pan-y":"auto",a.gestureTarget!=="shared"&&this.gestureHint&&(this.gestureHint.kill(),this.gestureHint=null),this.mouseCaptor.setSettings(this.internals.settings),this.touchCaptor.setSettings(this.internals.settings),this}},{key:"cleanCameraState",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=a.tolerance,s=i===void 0?0:i,o=a.boundaries,l=Z({},e),u=o||this.nodeExtent,d=ke(u.x,2),c=d[0],h=d[1],f=ke(u.y,2),v=f[0],_=f[1],b=[this.graphToViewport({x:c,y:v},{cameraState:e}),this.graphToViewport({x:h,y:v},{cameraState:e}),this.graphToViewport({x:c,y:_},{cameraState:e}),this.graphToViewport({x:h,y:_},{cameraState:e})],g=1/0,x=-1/0,m=1/0,p=-1/0;b.forEach(function(N){var z=N.x,I=N.y;g=Math.min(g,z),x=Math.max(x,z),m=Math.min(m,I),p=Math.max(p,I)});var y=x-g,T=p-m,E=this.getDimensions(),A=E.width,D=E.height,R=0,G=0;if(y>=A?x<A-s?R=x-(A-s):g>s&&(R=g-s):x>A+s?R=x-(A+s):g<-s&&(R=g+s),T>=D?p<D-s?G=p-(D-s):m>s&&(G=m-s):p>D+s?G=p-(D+s):m<-s&&(G=m+s),R||G){var k=this.viewportToFramedGraph({x:0,y:0},{cameraState:e}),S=this.viewportToFramedGraph({x:R,y:G},{cameraState:e});R=S.x-k.x,G=S.y-k.y,l.x+=R,l.y+=G}return l}},{key:"refreshMatrices",value:function(){var e=this.camera.getState(),a=this.getDimensions(),i=this.getGraphDimensions(),s=this.getStagePadding();this.matrix=Wt(e,a,i,s),this.invMatrix=Wt(e,a,i,s,!0),this.correctionRatio=Eu(this.matrix,e,a),this.graphToViewportRatio=this.getGraphToViewportRatio()}},{key:"processData",value:function(){var e;this.emit("beforeProcess"),(e=this.internals.attachmentManager)===null||e===void 0||e.clear();var a=Z({},this.pickingState.idsByKind),i=this.processNodes();(this.pendingProcess==="full"||i)&&this.processEdges(),Bh(this.pickingState,this.internals),Oh(a,this.pickingState.idsByKind)||this.internals.hoverResolver.invalidate(),this.pendingProcess="none",this.emit("afterProcess")}},{key:"render",value:function(){var e=this;if(this.contextLost)return this;this.emit("beforeRender");var a=function(){return e.internals.hoverResolver.frameRendered(),e.emit("afterRender"),e};if(this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null),this.resize(),(this.pendingProcess!=="none"||this.needToRefreshState)&&(this.labelRenderer.labelsDirty=!0),this.pendingProcess!=="none"&&this.processData(),this.needToRefreshState&&this.refreshState(),this.needToRefreshState=!1,this.stateManager.clearDirtyTracking(),this.pendingProcess!=="none"&&this.processData(),this.clear(),this.resetWebGLTexture(),!this.internals.graph.order)return a();var i=this.mouseCaptor,s=this.camera.isAnimating()||i.isMoving||i.draggedEvents||i.currentWheelDirection;if(this.refreshMatrices(),this.frameId++,this.internals.settings.renderEdgeLabels&&!this.internals.edgeLabelProgram){var o=this.createEdgeLabelPrograms(),l=o.labelProgram,u=o.labelBackgroundProgram;this.internals.edgeLabelProgram=l,this.internals.edgeLabelBackgroundProgram=u}var d=this.internals.settings.DEBUG_logRenderStats?this.getDebugPrograms():null;d&&d.forEach(function(ee){return ee.resetDebugStats()}),this.internals.settings.DEBUG_gpuTimerQueries&&this.beginGpuTimerQuery(),this.internals.nodeFrameTexture.ensureCapacity(this.internals.nodeDataTexture.getCapacity()),this.internals.edgeFrameTexture.ensureCapacity(this.internals.edgeDataTexture.getCapacity());var c=this.getRenderParams(),h=$e.edge.writesPickingThisFrame(this.internals)?c:Z(Z({},c),{},{pickingFrameBuffer:null});this.labelRenderer.resetFrame();var f=this.webGLContext,v=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),_=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);if(f.bindFramebuffer(f.FRAMEBUFFER,this.pickingFrameBuffer),f.viewport(0,0,v,_),f.clear(f.COLOR_BUFFER_BIT|f.DEPTH_BUFFER_BIT),f.bindFramebuffer(f.FRAMEBUFFER,null),f.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),f.clear(f.COLOR_BUFFER_BIT|f.DEPTH_BUFFER_BIT),this.internals.nodeDataTexture.upload(),this.internals.edgeDataTexture.upload(),this.nodeProgram.uploadLayerTexture(),this.edgeProgram.uploadAttributeTexture(),this.emit("afterTexturesUpload"),this.internals.nodeDataTexture.bind($i),this.internals.edgeDataTexture.bind(Vi),this.edgeFramePass.run(c,this.internals.edgeFrameTexture,this.internals.edgeDataTexture.getHighWaterMark(),this.edgeProgram.getAttributeTexture(),this.nodeProgram.getAttributeTexture()),this.internals.edgeFrameTexture.bind(ji),this.internals.settings.renderLabels){this.labelRenderer.computeDisplayedNodeLabels();var b=this.labelRenderer.buildFramePassPoints(),g=b.data,x=b.count;this.nodeFramePass.run(g,x,this.internals.nodeFrameTexture,c,this.nodeProgram.getAttributeTexture()),this.internals.nodeFrameTexture.bind(Hi)}this.internals.settings.renderEdgeLabels&&this.labelRenderer.computeDisplayedEdgeLabels();var m=$(this.customLayerPrograms.values()),p;try{for(m.s();!(p=m.n()).done;){var y=p.value.program;y.preRender&&y.preRender(c)}}catch(ee){m.e(ee)}finally{m.f()}f.bindFramebuffer(f.FRAMEBUFFER,null),f.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),f.blendFunc(f.ONE,f.ONE_MINUS_SRC_ALPHA);var T=!this.internals.settings.hideLabelsOnMove||!s,E=$(this.depthLayers),A;try{for(E.s();!(A=E.n()).done;){var D=A.value,R=$(this.customLayerPrograms.values()),G;try{for(R.s();!(G=R.n()).done;){var k=G.value;k.depth===D&&k.program.render(c)}}catch(ee){R.e(ee)}finally{R.f()}var S=this.depthRanges.edges[D];if(S&&(!this.internals.settings.hideEdgesOnMove||!s)){var N=$(S),z;try{for(N.s();!(z=N.n()).done;){var I=z.value,w=I.offset,P=I.count;P>0&&this.edgeProgram.render(h,w,P)}}catch(ee){N.e(ee)}finally{N.f()}}this.internals.settings.renderEdgeLabels&&T&&(this.labelRenderer.renderEdgeLabelBackgrounds($e.edgeLabel.writesPickingThisFrame(this.internals)?c:Z(Z({},c),{},{pickingFrameBuffer:null}),D),this.labelRenderer.renderEdgeLabels(c,D)),this.labelRenderer.cacheAttachments(D),this.labelRenderer.renderBackdrops(Z(Z({},c),{},{pickingFrameBuffer:null}),D);var L=this.depthRanges.nodes[D];if(L){var M=$(L),H;try{for(M.s();!(H=M.n()).done;){var j=H.value,O=j.offset,V=j.count;V>0&&this.nodeProgram.render(c,O,V)}}catch(ee){M.e(ee)}finally{M.f()}}T&&(this.labelRenderer.renderAttachments(Z(Z({},c),{},{pickingFrameBuffer:null}),D),this.labelRenderer.renderLabelBackgrounds($e.nodeLabel.writesPickingThisFrame(this.internals)?c:Z(Z({},c),{},{pickingFrameBuffer:null}),D),this.internals.settings.renderLabels&&this.labelRenderer.renderWebGLLabels(c,D))}}catch(ee){E.e(ee)}finally{E.f()}return this.labelRenderer.labelsDirty=!1,this.internals.settings.DEBUG_displayPickingLayer&&(f.bindFramebuffer(f.READ_FRAMEBUFFER,this.pickingFrameBuffer),f.bindFramebuffer(f.DRAW_FRAMEBUFFER,null),f.blitFramebuffer(0,0,v,_,0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio,f.COLOR_BUFFER_BIT,f.NEAREST)),this.internals.settings.DEBUG_gpuTimerQueries&&this.endGpuTimerQuery(),this.pollGpuTimerQueries(),d&&this.logRenderStats(d),a()}},{key:"getDebugPrograms",value:function(){return[this.nodeProgram,this.edgeProgram,this.internals.labelProgram,this.internals.edgeLabelProgram,this.internals.edgeLabelBackgroundProgram,this.internals.backdropProgram,this.internals.labelBackgroundProgram,this.internals.attachmentProgram].filter(function(e){return e!==null})}},{key:"logRenderStats",value:function(e){var a={},i=$(e),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;a[o.constructor.name]=Z({},o.debugStats)}}catch(l){i.e(l)}finally{i.f()}console.log("[sigma] DEBUG_logRenderStats: frame #".concat(this.frameId)),console.table(a)}},{key:"getGpuTimerExtension",value:function(){return this.gpuTimerExt===void 0&&(this.gpuTimerExt=this.webGLContext.getExtension("EXT_disjoint_timer_query_webgl2"),this.gpuTimerExt||console.warn("Sigma: DEBUG_gpuTimerQueries is enabled, but this browser/driver doesn't support EXT_disjoint_timer_query_webgl2.")),this.gpuTimerExt}},{key:"beginGpuTimerQuery",value:function(){var e=this.getGpuTimerExtension();if(e){var a=this.webGLContext,i=a.createQuery();i&&(a.beginQuery(e.TIME_ELAPSED_EXT,i),this.activeGpuTimerQuery=i)}}},{key:"endGpuTimerQuery",value:function(){!this.gpuTimerExt||!this.activeGpuTimerQuery||(this.webGLContext.endQuery(this.gpuTimerExt.TIME_ELAPSED_EXT),this.pendingGpuTimerQueries.push({query:this.activeGpuTimerQuery,frameId:this.frameId}),this.activeGpuTimerQuery=null)}},{key:"pollGpuTimerQueries",value:function(){if(this.pendingGpuTimerQueries.length!==0){var e=this.webGLContext,a=this.gpuTimerExt;if(!a){this.pendingGpuTimerQueries.forEach(function(c){var h=c.query;return e.deleteQuery(h)}),this.pendingGpuTimerQueries=[];return}var i=e.getParameter(a.GPU_DISJOINT_EXT),s=[],o=$(this.pendingGpuTimerQueries),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if(!e.getQueryParameter(u.query,e.QUERY_RESULT_AVAILABLE)){s.push(u);continue}if(!i){var d=e.getQueryParameter(u.query,e.QUERY_RESULT);console.log("[sigma] DEBUG_gpuTimerQueries: frame #".concat(u.frameId," GPU time = ").concat((d/1e6).toFixed(2),"ms"))}e.deleteQuery(u.query)}}catch(c){o.e(c)}finally{o.f()}this.pendingGpuTimerQueries=s}}},{key:"postEvaluateNode",value:function(e,a,i){var s=e;s.x===void 0&&(s.x=a.x),s.y===void 0&&(s.y=a.y),e.highlighted=i.isHighlighted;for(var o=0,l=this.nodeVariableEntries.length;o<l;o++){var u,d,c=ke(this.nodeVariableEntries[o],2),h=c[0],f=c[1];s[h]=(u=(d=s[h])!==null&&d!==void 0?d:a[h])!==null&&u!==void 0?u:f.default}}},{key:"addNode",value:function(e){var a=this.internals.graph.getNodeAttributes(e),i=this.stateManager.getNodeState(e),s=this.internals.nodeDataCache[e]||{};if(si(this.stylesDeclaration.nodes,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateNode(s,a,i),this.nodeReducer){var o=this.nodeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=Z(Z({},s),o)}if(typeof s.x!="number"||typeof s.y!="number")throw new Error('Sigma: could not find a valid position (x, y) for node "'.concat(e,'". ')+"Provide coordinates via node attributes, styles, or a nodeReducer.");this.internals.nodeShapeMap?(!s.shape||!(s.shape in this.internals.nodeShapeMap))&&(s.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(s.shape=this.nodeShapeSlug),this.internals.nodeDataCache[e]=s,this.nodeGraphCoords[e]={x:s.x,y:s.y},Xt(this.internals.nodesWithForcedLabels,e,Bt(s)),Xt(this.internals.nodesWithBackdrop,e,hi(s)),this.itemBuckets.nodes.set(e,s.depth)}},{key:"updateNode",value:function(e){this.addNode(e);var a=this.internals.nodeDataCache[e];this.normalizationFunction.applyTo(a)}},{key:"removeNode",value:function(e){zi(this.pickingState,"node",e),this.itemBuckets.nodes.remove(e),delete this.internals.nodeDataCache[e],delete this.nodeGraphCoords[e],delete this.nodeProgramIndex[e],this.internals.nodeDataTexture.free(e),this.internals.dragManager.removeNode(e),this.stateManager.removeNode(e),this.internals.nodesWithForcedLabels.delete(e),this.internals.nodesWithBackdrop.delete(e)}},{key:"postEvaluateEdge",value:function(e,a){for(var i=e,s=0,o=this.edgeVariableEntries.length;s<o;s++){var l,u,d=ke(this.edgeVariableEntries[s],2),c=d[0],h=d[1];i[c]=(l=(u=i[c])!==null&&u!==void 0?u:a[c])!==null&&l!==void 0?l:h.default}}},{key:"applyEdgeSpread",value:function(e,a,i){var s;if(!(i.parallelCount<=1)){var o=this.internals.graph.source(e),l=this.internals.graph.target(e),u=o===l,d=u?a.selfLoopPath||a.path:a.parallelPath||a.path,c=d?this.edgePathsByName.get(d):void 0;if(c!=null&&c.spread){var h=(s=a.parallelSpread)!==null&&s!==void 0?s:.25,f=c.spread.compute(i.parallelIndex,i.parallelCount,h);!u&&this.internals.graph.isDirected(e)&&o>l&&(f=-f),a[c.spread.variable]=f}}}},{key:"addEdge",value:function(e){var a=this.internals.graph.getEdgeAttributes(e),i=this.stateManager.getEdgeState(e),s={};if(li(this.stylesDeclaration.edges,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateEdge(s,a),this.edgeReducer){var o=this.edgeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=Z(Z({},s),o)}this.applyEdgeSpread(e,s,i),this.internals.edgeDataCache[e]=s,Xt(this.internals.edgesWithForcedLabels,e,Bt(s)),this.itemBuckets.edges.set(e,s.depth)}},{key:"updateEdge",value:function(e){this.addEdge(e)}},{key:"removeEdge",value:function(e){this.itemBuckets.edges.remove(e),delete this.internals.edgeDataCache[e],delete this.edgeProgramIndex[e],delete this.edgeTextureIndexCache[e],this.internals.edgeDataTexture.free(e),zi(this.pickingState,"edge",e),this.stateManager.removeEdge(e),this.internals.edgesWithForcedLabels.delete(e)}},{key:"clearNodeIndices",value:function(){var e;this.labelRenderer.resetLabelGrid(),this.autoRescaleFrozen||(this.nodeExtent={x:[0,1],y:[0,1]}),this.internals.nodeDataCache={},this.nodeGraphCoords={},this.nodeProgramIndex={},(e=this.internals.nodeDataTexture)===null||e===void 0||e.clear(),this.internals.nodesWithForcedLabels.clear(),this.internals.nodesWithBackdrop.clear(),this.prevNodeVisibilities={},this.itemBuckets.nodes.clearAll(),this.depthRanges.nodes={},this.nodeBaseDepth={}}},{key:"clearEdgeIndices",value:function(){var e;this.internals.edgeDataCache={},this.edgeProgramIndex={},this.edgeTextureIndexCache={},(e=this.internals.edgeDataTexture)===null||e===void 0||e.clear(),this.internals.edgesWithForcedLabels.clear(),this.itemBuckets.edges.clearAll(),this.depthRanges.edges={},this.edgeBaseDepth={},this.edgeGroups.clear()}},{key:"clearIndices",value:function(){this.clearEdgeIndices(),this.clearNodeIndices()}},{key:"clearNodeState",value:function(){this.labelRenderer.resetFrame(),this.internals.nodesWithBackdrop.clear(),this.internals.dragManager.clear(),this.autoRescaleFrozen=!1,this.stateManager.clearNodes(),$n(this.pickingState,"node")}},{key:"clearEdgeState",value:function(){this.labelRenderer.clearEdgeLabels(),this.stateManager.clearEdges(),$n(this.pickingState,"edge")}},{key:"clearState",value:function(){this.clearEdgeState(),this.clearNodeState(),this.stateManager.resetGraphState()}},{key:"addNodeToProgram",value:function(e,a){var i,s=this.internals.nodeDataCache[e];this.internals.nodeDataTexture.allocate(e),(i=this.internals.nodeDataTexture).updateNode.apply(i,[e,s.x,s.y,s.size,this.getNodeShapeId(s)].concat(le(wr(s)),[s.color]));var o=this.internals.nodeDataTexture.getIndex(e);this.nodeProgram.process(Ot(this.pickingState,"node",e),a,s,o),this.nodeProgramIndex[e]=a}},{key:"addEdgeToProgram",value:function(e,a){var i,s,o=this.internals.edgeDataCache[e],l=this.internals.graph.source(e),u=this.internals.graph.target(e),d=this.internals.edgeDataTexture.allocate(e);this.edgeTextureIndexCache[e]=d;var c=l===u,h=!c&&((i=(s=this.stateManager.getEdgeState(e))===null||s===void 0?void 0:s.parallelCount)!==null&&i!==void 0?i:1)>1,f=this.edgeProgram.resolveEdgeIds(o,c,h),v=f.pathId,_=f.headId,b=f.tailId,g=f.headLengthRatio,x=f.tailLengthRatio;this.internals.edgeDataTexture.updateEdge(e,this.internals.nodeDataTexture.getIndex(l),this.internals.nodeDataTexture.getIndex(u),o.size,g,x,v,_,b),this.edgeProgram.process(Ot(this.pickingState,"edge",e),a,this.internals.nodeDataCache[l],this.internals.nodeDataCache[u],o,d),this.edgeProgramIndex[e]=a}},{key:"getRenderParams",value:function(){return{frameId:this.frameId,matrix:this.matrix,invMatrix:this.invMatrix,width:this.width,height:this.height,pixelRatio:this.internals.pixelRatio,zoomRatio:this.camera.ratio,cameraAngle:this.camera.angle,sizeRatio:1/this.scaleSize(),correctionRatio:this.correctionRatio,downSizingRatio:this.internals.settings.pickingDownSizingRatio,minEdgeThickness:this.internals.settings.minEdgeThickness,antiAliasingFeather:this.internals.settings.antiAliasingFeather,nodePickingPadding:this.internals.settings.nodePickingPadding,edgePickingPadding:this.internals.settings.edgePickingPadding,labelPickingPadding:this.internals.settings.labelPickingPadding,nodeDataTextureUnit:$i,nodeDataTextureWidth:this.internals.nodeDataTexture.getTextureWidth(),nodeFrameTextureUnit:Hi,nodeFrameTextureWidth:this.internals.nodeFrameTexture.getTextureWidth(),edgeDataTextureUnit:Vi,edgeDataTextureWidth:this.internals.edgeDataTexture.getTextureWidth(),edgeFrameTextureUnit:ji,edgeFrameTextureWidth:this.internals.edgeFrameTexture.getTextureWidth(),pickingFrameBuffer:this.pickingFrameBuffer,labelPixelSnapping:this.internals.settings.labelPixelSnapping?1:0}}},{key:"getStagePadding",value:function(){var e=this.internals.settings,a=e.stagePadding,i=e.autoRescale;return i&&a||0}},{key:"getLayerElement",value:function(e){if(e==="mouse")return this.mouseLayer;var a=this.extraElements[e];if(!a)throw new Error('Sigma: layer "'.concat(e,'" does not exist'));return a}},{key:"initWebGLContext",value:function(){var e=this,a=this.createWebGLContext("stage");this.stageCanvas=this.extraElements.stage,this.webGLContext=a,this.stageCanvas.addEventListener("webglcontextlost",function(i){e.webGLContext&&(i.preventDefault(),e.contextLost=!0,e.renderFrame&&(cancelAnimationFrame(e.renderFrame),e.renderFrame=null),e.gpuTimerExt=void 0,e.activeGpuTimerQuery=null,e.pendingGpuTimerQueries=[],e.emit("webglContextLost"))}),this.stageCanvas.addEventListener("webglcontextrestored",function(){requestAnimationFrame(function(){e.webGLContext&&!e.webGLContext.isContextLost()&&e.restoreWebGLContext()})}),this.initPickingFramebuffer()}},{key:"initPickingFramebuffer",value:function(){var e=this.webGLContext,a=e.createFramebuffer();if(!a)throw new Error("Sigma: cannot create picking frame buffer");e.bindFramebuffer(e.FRAMEBUFFER,a);var i=e.createTexture();if(!i)throw new Error("Sigma: cannot create picking texture");e.bindTexture(e.TEXTURE_2D,i),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,i,0);var s=e.createRenderbuffer();if(!s)throw new Error("Sigma: cannot create picking depth buffer");if(e.bindRenderbuffer(e.RENDERBUFFER,s),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,1,1),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,s),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw new Error("Sigma: picking framebuffer is not complete");e.bindFramebuffer(e.FRAMEBUFFER,null),this.pickingFrameBuffer=a,this.pickingTexture=i,this.pickingDepthBuffer=s}},{key:"initPrograms",value:function(e,a){var i=this,s=this.webGLContext,o=ch(s,this.pickingFrameBuffer,i,e?.nodes,a.antialiasNodes),l=o.nodeProgram,u=o.labelProgram,d=o.backdropProgram,c=o.labelBackgroundProgram,h=o.attachmentProgram,f=o.framePass,v=o.shapeSlug,_=o.shapeNameToIndex,b=o.shapeGlobalIds,g=o.variables;this.nodeProgram=l,this.nodeFramePass=f,this.nodeVariableEntries=Object.entries(g),v&&(this.nodeShapeSlug=v);var x=hh(s,this.pickingFrameBuffer,i,e?.edges,a.antialiasEdges,e?.nodes),m=x.edgeProgram,p=x.createLabelPrograms,y=x.framePass,T=x.variables,E=x.paths;return this.createEdgeLabelPrograms=p,this.edgeProgram=m,this.edgeFramePass=y,this.edgeVariableEntries=Object.entries(T),this.edgePathsByName=new Map(E.map(function(A){return[A.name,A]})),{labelProgram:u,edgeLabelProgram:null,edgeLabelBackgroundProgram:null,backdropProgram:d,labelBackgroundProgram:c,attachmentProgram:h,nodeShapeMap:_??null,nodeGlobalShapeIds:b??null}}},{key:"restoreWebGLContext",value:function(){var e,a,i,s,o,l=this.internals;this.initPickingFramebuffer(),(e=l.nodeDataTexture)===null||e===void 0||e.restore(),(a=l.nodeFrameTexture)===null||a===void 0||a.restore(),(i=l.edgeDataTexture)===null||i===void 0||i.restore(),(s=l.edgeFrameTexture)===null||s===void 0||s.restore(),(o=l.attachmentManager)===null||o===void 0||o.restore(),l.hoverResolver.reset(),Object.assign(l,this.initPrograms(l.primitives,l.settings));var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;c.program.kill(),c.program=c.factory(this.webGLContext)}}catch(h){u.e(h)}finally{u.f()}this.contextLost=!1,this.emit("webglContextRestored"),this.refresh()}},{key:"createLayer",value:function(e,a){var i=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};if(this.extraElements[e])throw new Error('Sigma: a layer named "'.concat(e,'" already exists'));var s=kn(a,{position:"absolute"},{class:"sigma-".concat(e)});return i.style&&Object.assign(s.style,i.style),this.extraElements[e]=s,"beforeLayer"in i&&i.beforeLayer?this.getLayerElement(i.beforeLayer).before(s):"afterLayer"in i&&i.afterLayer?this.getLayerElement(i.afterLayer).after(s):this.container.appendChild(s),s}},{key:"createCanvas",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.createLayer(e,"canvas",a)}},{key:"createWebGLContext",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=this.createCanvas(e,a);a.hidden&&i.remove();var s=i.getContext("webgl2",Z({preserveDrawingBuffer:!1,antialias:!1,depth:!0},a));if(!s)throw new Error("Sigma: WebGL 2 is not supported by your browser. Please use a modern browser (Chrome 56+, Firefox 51+, Safari 15+, Edge 79+).");return s.blendFunc(s.ONE,s.ONE_MINUS_SRC_ALPHA),s}},{key:"killLayer",value:function(e){if(e==="stage"||e==="mouse")throw new Error('Sigma: cannot kill built-in layer "'.concat(e,'"'));var a=this.extraElements[e];if(!a)throw new Error("Sigma: cannot kill layer ".concat(e,", which does not exist"));return a.remove(),delete this.extraElements[e],this}},{key:"getWebGLContext",value:function(){if(!this.webGLContext)throw new Error("Sigma: WebGL context is not available");return this.webGLContext}},{key:"getNodeDataTexture",value:function(){if(!this.internals.nodeDataTexture)throw new Error("Sigma: node data texture is not available");return this.internals.nodeDataTexture}},{key:"getNormalizationFunction",value:function(){return this.normalizationFunction}},{key:"addCustomLayerProgram",value:function(e,a,i){var s;if(!this.depthLayers.includes(a))throw new Error('Sigma: cannot add custom layer program at depth "'.concat(a,'", ')+"it must be declared in primitives.depthLayers. Current layers: ".concat(this.depthLayers.join(", ")));(s=this.customLayerPrograms.get(e))===null||s===void 0||s.program.kill();var o=i(this.webGLContext);return this.customLayerPrograms.set(e,{depth:a,factory:i,program:o}),o.cacheData&&o.cacheData(),this.scheduleRender(),this}},{key:"removeCustomLayerProgram",value:function(e){var a=this.customLayerPrograms.get(e);return a&&(a.program.kill(),this.customLayerPrograms.delete(e),this.scheduleRender()),this}},{key:"getCamera",value:function(){return this.camera}},{key:"setCamera",value:function(e){return this.camera.cancelAnimation(),this.unbindCameraHandlers(),this.camera=e,this.bindCameraHandlers(),this.scheduleRender(),this}},{key:"getContainer",value:function(){return this.container}},{key:"getGraph",value:function(){return this.internals.graph}},{key:"setGraph",value:function(e){return e===this.internals.graph?this:(this.stateManager.pruneNodes(function(a){return e.hasNode(a)}),this.stateManager.pruneEdges(function(a){return e.hasEdge(a)}),this.unbindGraphHandlers(),this.checkEdgesEventsFrame!==null&&(cancelAnimationFrame(this.checkEdgesEventsFrame),this.checkEdgesEventsFrame=null),this.internals.graph=e,this.autoRescaleFrozen=!1,this.bindGraphHandlers(),this.refresh(),this)}},{key:"getMouseCaptor",value:function(){return this.mouseCaptor}},{key:"getTouchCaptor",value:function(){return this.touchCaptor}},{key:"getDimensions",value:function(){return{width:this.width,height:this.height}}},{key:"getGraphDimensions",value:function(){var e=this.customBBox||this.nodeExtent;return{width:e.x[1]-e.x[0]||1,height:e.y[1]-e.y[0]||1}}},{key:"getNodeDisplayData",value:function(e){var a=this.internals.nodeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getEdgeDisplayData",value:function(e){var a=this.internals.edgeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getNodeState",value:function(e){return this.stateManager.getNodeState(e)}},{key:"getEdgeState",value:function(e){return this.stateManager.getEdgeState(e)}},{key:"getGraphState",value:function(){return this.stateManager.getGraphState()}},{key:"setNodeState",value:function(e,a){return this.stateManager.setNodeState(e,a),this}},{key:"setEdgeState",value:function(e,a){return this.stateManager.setEdgeState(e,a),this}},{key:"setGraphState",value:function(e){return this.stateManager.setGraphState(e),this}},{key:"_setPanning",value:function(e){this.stateManager.setGraphState({isPanning:e})}},{key:"_setZooming",value:function(e){this.stateManager.setGraphState({isZooming:e})}},{key:"_hasNodeDrag",value:function(){var e=this.internals.dragManager;return!!(e.pendingNode||e.session)}},{key:"_showGestureHint",value:function(e){var a=this.internals.settings;a.gestureTarget==="shared"&&(this.gestureHint=this.gestureHint||new rf(this.container),this.gestureHint.show(e,a))}},{key:"setNodesState",value:function(e,a){return this.stateManager.setNodesState(e,a),this}},{key:"setEdgesState",value:function(e,a){return this.stateManager.setEdgesState(e,a),this}},{key:"updateContainerCursor",value:function(){var e=this.stateManager.hovered,a=this.resolvedStageStyle.cursor||"";this.container.style.cursor=e&&Uh(this.internals,e)||a}},{key:"refreshStageStyle",value:function(){this.resolvedStageStyle=ui(this.stylesDeclaration.stage,this.stateManager.graphState),this.resolvedStageStyle.background!==void 0&&(this.container.style.backgroundColor=this.resolvedStageStyle.background),this.updateContainerCursor()}},{key:"getNodeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedNodeLabels)}},{key:"getEdgeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedEdgeLabels)}},{key:"getSettings",value:function(){return Z({},this.internals.settings)}},{key:"getSetting",value:function(e){return this.internals.settings[e]}},{key:"getStyles",value:function(){return Z({},this.stylesDeclaration)}},{key:"getPrimitives",value:function(){return Z({},this.internals.primitives)}},{key:"setSetting",value:function(e,a){return this.internals.settings[e]=a,Ar(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"updateSetting",value:function(e,a){return this.setSetting(e,a(this.internals.settings[e])),this}},{key:"setSettings",value:function(e){return this.internals.settings=Z(Z({},this.internals.settings),e),Ar(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"resize",value:function(e){var a=this.width,i=this.height;if(this.width=this.container.offsetWidth,this.height=this.container.offsetHeight,this.internals.pixelRatio=ta(),this.width===0)if(this.internals.settings.allowInvalidContainer)this.width=1;else throw new Error("Sigma: Container has no width. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(this.height===0)if(this.internals.settings.allowInvalidContainer)this.height=1;else throw new Error("Sigma: Container has no height. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(!e&&a===this.width&&i===this.height)return this;this.labelRenderer.labelsDirty=!0;for(var s=0,o=[this.mouseLayer].concat(le(Object.values(this.extraElements)));s<o.length;s++){var l=o[s];l.style.width=this.width+"px",l.style.height=this.height+"px"}return this.webGLContext&&(this.stageCanvas.setAttribute("width",this.width*this.internals.pixelRatio+"px"),this.stageCanvas.setAttribute("height",this.height*this.internals.pixelRatio+"px"),this.webGLContext.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio)),this.emit("resize"),this}},{key:"clear",value:function(){return this.emit("beforeClear"),this.webGLContext.bindFramebuffer(WebGLRenderingContext.FRAMEBUFFER,null),this.webGLContext.clear(WebGLRenderingContext.COLOR_BUFFER_BIT),this.emit("afterClear"),this}},{key:"scheduleStateRefresh",value:function(){this.needToRefreshState=!0,this.scheduleRender()}},{key:"refreshState",value:function(){var e=this,a;this.stateManager.flushGraphStateFlags();var i=this.stateManager.graphStateChanged&&this.internals.nodeStyleAnalysis.dependency==="graph-state",s=this.stateManager.graphStateChanged&&this.edgeStyleAnalysis.dependency==="graph-state",o=!1;if(i)this.internals.graph.forEachNode(function(v){e.refreshNodeState(v)&&(o=!0)});else if(this.internals.nodeStyleAnalysis.dependency!=="static"){var l=$(this.stateManager.dirtyNodes),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;this.refreshNodeState(d)&&(o=!0)}}catch(v){l.e(v)}finally{l.f()}}if(s)this.internals.graph.forEachEdge(function(v){e.refreshEdgeState(v)&&(o=!0)});else if(this.edgeStyleAnalysis.dependency!=="static"){var c=$(this.stateManager.dirtyEdges),h;try{for(c.s();!(h=c.n()).done;){var f=h.value;this.refreshEdgeState(f)&&(o=!0)}}catch(v){c.e(v)}finally{c.f()}}this.stateManager.graphStateChanged&&(a=this.stylesDeclaration)!==null&&a!==void 0&&a.stage&&this.refreshStageStyle(),this.stateManager.clearDirtyTracking(),o&&(this.pendingProcess="full")}},{key:"refreshNodeState",value:function(e){var a=this.internals.nodeDataCache[e];if(!a||this.nodeReducer){var i,s,o,l,u=(i=this.internals.nodeDataCache[e])===null||i===void 0?void 0:i.depth,d=(s=this.internals.nodeDataCache[e])===null||s===void 0?void 0:s.zIndex,c=(o=this.internals.nodeDataCache[e])===null||o===void 0?void 0:o.labelAttachment;this.updateNode(e);var h=this.internals.nodeDataCache[e];this.internals.attachmentManager&&h.labelAttachment!==c&&this.internals.attachmentManager.invalidateNode(e);var f;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&h.shape&&h.shape in this.internals.nodeShapeMap?f=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[h.shape]]:f=Qn(h.shape||"circle"),(l=this.internals.nodeDataTexture).updateNode.apply(l,[e,h.x,h.y,h.size,f].concat(le(wr(h)),[h.color])),u&&h.depth!==u&&this.updateNodeDepthRanges(e,u,h.depth);var v=this.nodeProgramIndex[e];return v!==void 0&&(this.addNodeToProgram(e,v),this.nodeProgram.invalidateBuffers()),d!==void 0&&h.zIndex!==d}var _=this.internals.graph.getNodeAttributes(e),b=this.stateManager.getNodeState(e),g=a.size,x=a.shape,m=a.depth,p=a.zIndex,y=a.labelAttachment,T=a.rotationAlignment,E=a.labelRotationAlignment,A=a.color;si(this.stylesDeclaration.nodes,_,b,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateNode(a,_,b);var D=this.nodeGraphCoords[e],R=a.x!==D.x||a.y!==D.y;if(R&&(D.x=a.x,D.y=a.y),this.normalizationFunction.applyTo(a),this.internals.nodeShapeMap?(!a.shape||!(a.shape in this.internals.nodeShapeMap))&&(a.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(a.shape=this.nodeShapeSlug),this.internals.attachmentManager&&a.labelAttachment!==y&&this.internals.attachmentManager.invalidateNode(e),Xt(this.internals.nodesWithForcedLabels,e,Bt(a)),Xt(this.internals.nodesWithBackdrop,e,hi(a)),R||a.size!==g||a.shape!==x||a.rotationAlignment!==T||a.labelRotationAlignment!==E||a.color!==A){var G,k;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&a.shape&&a.shape in this.internals.nodeShapeMap?k=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[a.shape]]:k=Qn(a.shape||"circle"),(G=this.internals.nodeDataTexture).updateNode.apply(G,[e,a.x,a.y,a.size,k].concat(le(wr(a)),[a.color]))}this.itemBuckets.nodes.set(e,a.depth),a.depth!==m&&this.updateNodeDepthRanges(e,m,a.depth);var S=this.nodeProgramIndex[e];return S!==void 0&&(this.addNodeToProgram(e,S),this.nodeProgram.invalidateBuffers()),a.zIndex!==p}},{key:"refreshEdgeState",value:function(e){var a=this.internals.edgeDataCache[e];if(!a||this.edgeReducer){var i=a?.depth,s=a?.zIndex;this.updateEdge(e);var o=this.internals.edgeDataCache[e];i&&o.depth!==i&&this.updateEdgeDepthRanges(e,i,o.depth);var l=this.edgeProgramIndex[e];return l!==void 0&&(this.addEdgeToProgram(e,l),this.edgeProgram.invalidateBuffers()),s!==void 0&&o.zIndex!==s}var u=this.internals.graph.getEdgeAttributes(e),d=this.stateManager.getEdgeState(e),c=a.depth,h=a.zIndex,f=a.size,v=a.path,_=a.selfLoopPath,b=a.parallelPath,g=a.head,x=a.tail;li(this.stylesDeclaration.edges,u,d,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateEdge(a,u),this.applyEdgeSpread(e,a,d),Xt(this.internals.edgesWithForcedLabels,e,Bt(a)),this.itemBuckets.edges.set(e,a.depth),a.depth!==c&&this.updateEdgeDepthRanges(e,c,a.depth);var m=this.edgeProgramIndex[e];if(m!==void 0){var p=a.size!==f||a.path!==v||a.selfLoopPath!==_||a.parallelPath!==b||a.head!==g||a.tail!==x;if(p)this.addEdgeToProgram(e,m),this.edgeProgram.invalidateBuffers();else{var y=this.internals.graph.source(e),T=this.internals.graph.target(e),E=this.internals.nodeDataCache[y],A=this.internals.nodeDataCache[T],D=this.edgeTextureIndexCache[e];this.edgeProgram.process(Ot(this.pickingState,"edge",e),m,E,A,a,D),this.edgeProgram.invalidateBuffers()}}return a.zIndex!==h}},{key:"refresh",value:function(e){var a=this,i=e?.skipIndexation!==void 0?e?.skipIndexation:!1,s=e?.schedule!==void 0?e.schedule:!1,o=!e||!e.partialGraph;if(o)this.clearEdgeIndices(),this.clearNodeIndices(),this.internals.graph.forEachNode(function(E){return a.addNode(E)}),this.edgeGroups.rebuild(),this.internals.graph.forEachEdge(function(E){return a.addEdge(E)}),this.pendingProcess="full";else{for(var l,u,d=((l=e.partialGraph)===null||l===void 0?void 0:l.nodes)||[],c=0,h=d?.length||0;c<h;c++){var f,v,_=""+d[c],b=(f=this.internals.nodeDataCache[_])===null||f===void 0?void 0:f.labelAttachment;if(this.updateNode(_),this.internals.attachmentManager&&((v=this.internals.nodeDataCache[_])!==null&&v!==void 0&&v.labelAttachment||b)&&this.internals.attachmentManager.invalidateNode(_),i){var g=this.nodeProgramIndex[_];if(g===void 0)throw new Error('Sigma: node "'.concat(_,`" can't be repaint`));this.addNodeToProgram(_,g)}}i&&d.length>0&&(this.nodeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0);for(var x=(e==null||(u=e.partialGraph)===null||u===void 0?void 0:u.edges)||[],m=0,p=x.length;m<p;m++){var y=""+x[m];if(this.updateEdge(y),i){var T=this.edgeProgramIndex[y];if(T===void 0)throw new Error('Sigma: edge "'.concat(y,`" can't be repaint`));this.addEdgeToProgram(y,T)}}i&&x.length>0&&(this.edgeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0),!i&&this.pendingProcess!=="full"&&(this.pendingProcess=x.length>0?"full":"nodes")}return s?this.scheduleRender():this.render(),this}},{key:"scheduleRender",value:function(){var e=this;return this.renderFrame||(this.renderFrame=requestAnimationFrame(function(){e.render()})),this}},{key:"scheduleRefresh",value:function(e){return this.refresh(Z(Z({},e),{},{schedule:!0}))}},{key:"getViewportZoomedState",value:function(e,a){var i=this.camera.getState(),s=i.ratio,o=i.angle,l=i.x,u=i.y,d=this.internals.settings,c=d.minCameraRatio,h=d.maxCameraRatio;typeof h=="number"&&(a=Math.min(a,h)),typeof c=="number"&&(a=Math.max(a,c));var f=a/s,v={x:this.width/2,y:this.height/2},_=this.viewportToFramedGraph(e),b=this.viewportToFramedGraph(v);return{angle:o,x:(_.x-b.x)*(1-f)+l,y:(_.y-b.y)*(1-f)+u,ratio:a}}},{key:"viewRectangle",value:function(){var e=this.viewportToFramedGraph({x:0,y:0}),a=this.viewportToFramedGraph({x:this.width,y:0}),i=this.viewportToFramedGraph({x:0,y:this.height});return{x1:e.x,y1:e.y,x2:a.x,y2:a.y,height:a.y-i.y}}},{key:"framedGraphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?Wt(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding()):this.matrix),o=Cn(s,e);return{x:(1+o.x)*this.width/2,y:(1-o.y)*this.height/2}}},{key:"viewportToFramedGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?Wt(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding(),!0):this.invMatrix),o=Cn(s,{x:e.x/this.width*2-1,y:1-e.y/this.height*2});return isNaN(o.x)&&(o.x=0),isNaN(o.y)&&(o.y=0),o}},{key:"viewportToGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.normalizationFunction.inverse(this.viewportToFramedGraph(e,a))}},{key:"graphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.framedGraphToViewport(this.normalizationFunction(e),a)}},{key:"graphToFramedGraph",value:function(e){return this.normalizationFunction(e)}},{key:"framedGraphToGraph",value:function(e){return this.normalizationFunction.inverse(e)}},{key:"getGraphToViewportRatio",value:function(){var e={x:0,y:0},a={x:1,y:1},i=Math.sqrt(Math.pow(e.x-a.x,2)+Math.pow(e.y-a.y,2)),s=this.graphToViewport(e),o=this.graphToViewport(a),l=Math.sqrt(Math.pow(s.x-o.x,2)+Math.pow(s.y-o.y,2));return l/i}},{key:"computeNodeExtent",value:function(){var e=this.nodeGraphCoords,a=Object.keys(e);if(!a.length)return{x:[0,1],y:[0,1]};for(var i=1/0,s=-1/0,o=1/0,l=-1/0,u=0,d=a.length;u<d;u++){var c=e[a[u]],h=c.x,f=c.y;h<i&&(i=h),h>s&&(s=h),f<o&&(o=f),f>l&&(l=f)}return{x:[i,s],y:[o,l]}}},{key:"getBBox",value:function(){return this.nodeExtent}},{key:"getCustomBBox",value:function(){return this.customBBox}},{key:"setCustomBBox",value:function(e){return this.customBBox=e,this.scheduleRender(),this}},{key:"kill",value:function(){var e,a,i,s,o;this.emit("kill"),this.removeAllListeners(),this.camera.cancelAnimation(),this.unbindCameraHandlers(),window.removeEventListener("resize",this.activeListeners.handleResize),this.mouseCaptor.kill(),this.touchCaptor.kill(),this.internals.hoverResolver.kill(),this.unbindGraphHandlers(),this.clearIndices(),this.clearState(),this.internals.nodeDataCache={},this.internals.edgeDataCache={},this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null);for(var l=this.container;l.firstChild;)l.removeChild(l.firstChild);this.nodeProgram.kill(),this.nodeFramePass.kill(),this.edgeProgram.kill(),this.edgeFramePass.kill(),this.internals.labelProgram.kill(),(e=this.internals.edgeLabelProgram)===null||e===void 0||e.kill(),(a=this.internals.edgeLabelBackgroundProgram)===null||a===void 0||a.kill(),this.internals.backdropProgram.kill(),this.internals.labelBackgroundProgram.kill(),(i=this.internals.attachmentProgram)===null||i===void 0||i.kill(),(s=this.internals.attachmentManager)===null||s===void 0||s.kill(),this.internals.attachmentProgram=null,this.internals.attachmentManager=null;var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value.program;c.kill()}}catch(v){u.e(v)}finally{u.f()}if(this.customLayerPrograms.clear(),this.sdfAtlas&&(this.sdfAtlas=null),this.internals.nodeDataTexture&&(this.internals.nodeDataTexture.kill(),this.internals.nodeDataTexture=null),this.internals.nodeFrameTexture&&(this.internals.nodeFrameTexture.kill(),this.internals.nodeFrameTexture=null),this.internals.edgeDataTexture&&(this.internals.edgeDataTexture.kill(),this.internals.edgeDataTexture=null),this.internals.edgeFrameTexture&&(this.internals.edgeFrameTexture.kill(),this.internals.edgeFrameTexture=null),this.webGLContext){var h;(h=this.webGLContext.getExtension("WEBGL_lose_context"))===null||h===void 0||h.loseContext(),this.webGLContext=null}(o=this.gestureHint)===null||o===void 0||o.kill(),this.gestureHint=null,this.mouseLayer.remove();for(var f in this.extraElements)this.extraElements[f].remove();this.extraElements={}}},{key:"scaleSize",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:1,a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:this.camera.ratio;return e/this.internals.settings.zoomToSizeRatioFunction(a)*(this.getSetting("itemSizesReference")==="positions"?a*this.graphToViewportRatio:1)}},{key:"getStageCanvas",value:function(){return this.stageCanvas}},{key:"getMouseLayer",value:function(){return this.mouseLayer}}])})(Sa),ff=hf,Lr,qi;function Rs(){if(qi)return Lr;qi=1;function r(t){return!t||typeof t!="object"||typeof t=="function"||Array.isArray(t)||t instanceof Set||t instanceof Map||t instanceof RegExp||t instanceof Date}function n(t,e){t=t||{};var a={};for(var i in e){var s=t[i],o=e[i];if(!r(o)){a[i]=n(s,o);continue}s===void 0?a[i]=o:a[i]=s}return a}return Lr=n,Lr}var Pr,Xi;function gf(){if(Xi)return Pr;Xi=1;var r=dr();return Pr=function(t){if(!r(t))throw new Error("graphology-utils/infer-type: expecting a valid graphology instance.");var e=t.type;return e!=="mixed"?e:t.directedSize===0&&t.undirectedSize===0||t.directedSize>0&&t.undirectedSize>0?"mixed":t.directedSize>0?"directed":"undirected"},Pr}var Ir,Yi;function Ds(){if(Yi)return Ir;Yi=1;function r(n){if(typeof n!="function")throw new Error("obliterator/iterator: expecting a function!");this.next=n}return typeof Symbol<"u"&&(r.prototype[Symbol.iterator]=function(){return this}),r.of=function(){var n=arguments,t=n.length,e=0;return new r(function(){return e>=t?{done:!0}:{done:!1,value:n[e++]}})},r.empty=function(){var n=new r(function(){return{done:!0}});return n},r.fromSequence=function(n){var t=0,e=n.length;return new r(function(){return t>=e?{done:!0}:{done:!1,value:n[t++]}})},r.is=function(n){return n instanceof r?!0:typeof n=="object"&&n!==null&&typeof n.next=="function"},Ir=r,Ir}var Fr={},Ki;function Na(){return Ki||(Ki=1,(function(r){var n=Math.pow(2,8)-1,t=Math.pow(2,16)-1,e=Math.pow(2,32)-1,a=Math.pow(2,7)-1,i=Math.pow(2,15)-1,s=Math.pow(2,31)-1;r.getPointerArray=function(l){var u=l-1;if(u<=n)return Uint8Array;if(u<=t)return Uint16Array;if(u<=e)return Uint32Array;throw new Error("mnemonist: Pointer Array of size > 4294967295 is not supported.")},r.getSignedPointerArray=function(l){var u=l-1;return u<=a?Int8Array:u<=i?Int16Array:u<=s?Int32Array:Float64Array},r.getNumberType=function(l){return l===(l|0)?Math.sign(l)===-1?l<=127&&l>=-128?Int8Array:l<=32767&&l>=-32768?Int16Array:Int32Array:l<=255?Uint8Array:l<=65535?Uint16Array:Uint32Array:Float64Array};var o={Uint8Array:1,Int8Array:2,Uint16Array:3,Int16Array:4,Uint32Array:5,Int32Array:6,Float32Array:7,Float64Array:8};r.getMinimalRepresentation=function(l,u){var d=null,c=0,h,f,v,_,b;for(_=0,b=l.length;_<b;_++)v=u?u(l[_]):l[_],f=r.getNumberType(v),h=o[f.name],h>c&&(c=h,d=f);return d},r.isTypedArray=function(l){return typeof ArrayBuffer<"u"&&ArrayBuffer.isView(l)},r.concat=function(){var l=0,u,d,c;for(u=0,c=arguments.length;u<c;u++)l+=arguments[u].length;var h=new arguments[0].constructor(l);for(u=0,d=0;u<c;u++)h.set(arguments[u],d),d+=arguments[u].length;return h},r.indices=function(l){for(var u=r.getPointerArray(l),d=new u(l),c=0;c<l;c++)d[c]=c;return d}})(Fr)),Fr}var Nr,Zi;function pf(){if(Zi)return Nr;Zi=1;var r=Ds(),n=Na().getPointerArray;function t(e,a){arguments.length<2&&(a=e,e=Array);var i=n(a);this.size=0,this.length=a,this.dense=new i(a),this.sparse=new i(a),this.vals=new e(a)}return t.prototype.clear=function(){this.size=0},t.prototype.has=function(e){var a=this.sparse[e];return a<this.size&&this.dense[a]===e},t.prototype.get=function(e){var a=this.sparse[e];if(a<this.size&&this.dense[a]===e)return this.vals[a]},t.prototype.set=function(e,a){var i=this.sparse[e];return i<this.size&&this.dense[i]===e?(this.vals[i]=a,this):(this.dense[this.size]=e,this.sparse[e]=this.size,this.vals[this.size]=a,this.size++,this)},t.prototype.delete=function(e){var a=this.sparse[e];return a>=this.size||this.dense[a]!==e?!1:(a=this.dense[this.size-1],this.dense[this.sparse[e]]=a,this.sparse[a]=this.sparse[e],this.size--,!0)},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=0;i<this.size;i++)e.call(a,this.vals[i],this.dense[i])},t.prototype.keys=function(){var e=this.size,a=this.dense,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.values=function(){var e=this.size,a=this.vals,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.entries=function(){var e=this.size,a=this.dense,i=this.vals,s=0;return new r(function(){if(s<e){var o=[a[s],i[s]];return s++,{value:o}}return{done:!0}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.entries),t.prototype.inspect=function(){for(var e=new Map,a=0;a<this.size;a++)e.set(this.dense[a],this.vals[a]);return Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.length=this.length,this.vals.constructor!==Array&&(e.type=this.vals.constructor.name),e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),Nr=t,Nr}var Gr,Qi;function vf(){if(Qi)return Gr;Qi=1;var r=Ds(),n=Na().getPointerArray;function t(e){var a=n(e);this.start=0,this.size=0,this.capacity=e,this.dense=new a(e),this.sparse=new a(e)}return t.prototype.clear=function(){this.start=0,this.size=0},t.prototype.has=function(e){if(this.size===0)return!1;var a=this.sparse[e],i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;return i&&this.dense[a]===e},t.prototype.enqueue=function(e){var a=this.sparse[e];if(this.size!==0){var i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;if(i&&this.dense[a]===e)return this}return a=(this.start+this.size)%this.capacity,this.dense[a]=e,this.sparse[e]=a,this.size++,this},t.prototype.dequeue=function(){if(this.size!==0){var e=this.start;this.size--,this.start++,this.start===this.capacity&&(this.start=0);var a=this.dense[e];return this.sparse[a]=this.capacity,a}},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=this.capacity,s=this.size,o=this.start,l=0;l<s;)e.call(a,this.dense[o],l,this),o++,l++,o===i&&(o=0)},t.prototype.values=function(){var e=this.dense,a=this.capacity,i=this.size,s=this.start,o=0;return new r(function(){if(o>=i)return{done:!0};var l=e[s];return s++,o++,s===a&&(s=0),{value:l,done:!1}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.values),t.prototype.inspect=function(){var e=[];return this.forEach(function(a){e.push(a)}),Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.capacity=this.capacity,e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),Gr=t,Gr}var zr,Ji;function mf(){if(Ji)return zr;Ji=1;function r(t){return function(e){return typeof e!="number"&&(e=e.length),Math.floor(t()*e)}}var n=r(Math.random);return n.createRandomIndex=r,zr=n,zr}var qn={},Tn={},eo;function Cs(){if(eo)return Tn;eo=1;function r(e){return typeof e!="number"||isNaN(e)?1:e}function n(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getNodeAttributes(d))},i.fromEntry=function(u,d){return o(d)}):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createNodeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){return s(e(d,u.getNodeAttributes(d)))},i.fromEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l),i}function t(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getEdgeAttributes(d))},i.fromEntry=function(u,d){return o(d)},i.fromPartialEntry=i.fromEntry,i.fromMinimalEntry=i.fromEntry):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createEdgeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){var c=u.extremities(d);return s(e(d,u.getEdgeAttributes(d),c[0],c[1],u.getNodeAttributes(c[0]),u.getNodeAttributes(c[1]),u.isUndirected(d)))},i.fromEntry=function(u,d,c,h,f,v,_){return s(e(u,d,c,h,f,v,_))},i.fromPartialEntry=function(u,d,c,h){return s(e(u,d,c,h))},i.fromMinimalEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l,i.fromMinimalEntry=l),i}return Tn.createNodeValueGetter=n,Tn.createEdgeValueGetter=t,Tn.createEdgeWeightGetter=function(e){return t(e,r)},Tn}var to;function bf(){if(to)return qn;to=1;var r=Na(),n=Rs(),t=Cs().createEdgeWeightGetter,e=Symbol.for("nodejs.util.inspect.custom"),a={getEdgeWeight:"weight",keepDendrogram:!1,resolution:1};function i(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),f=r.getPointerArray(o.order+1),v=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new f(c),this.weights=new v(c),this.loops=new v(o.order),this.starts=new h(o.order+1),this.belongings=new f(o.order),this.dendrogram=[],this.mapping=null,this.counts=new f(o.order),this.unused=new f(o.order),this.totalWeights=new v(o.order);var _={},b,g=0,x=0,m=this;o.forEachNode(function(p){m.nodes[g]=p,_[p]=g,x+=o.undirectedDegreeWithoutSelfLoops(p),m.starts[g]=x,m.belongings[g]=g,m.counts[g]=1,g++}),o.forEachEdge(function(p,y,T,E,A,D,R){if(b=d(p,y,T,E,A,D,R),T=_[T],E=_[E],m.M+=b,T===E)m.totalWeights[T]+=b*2,m.loops[T]=b*2;else{m.totalWeights[T]+=b,m.totalWeights[E]+=b;var G=--m.starts[T],k=--m.starts[E];m.neighborhood[G]=E,m.neighborhood[k]=T,m.weights[G]=b,m.weights[k]=b}}),this.starts[g]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}i.prototype.isolate=function(o,l){var u=this.belongings[o];if(this.counts[u]===1)return u;var d=this.unused[--this.U],c=this.loops[o];return this.totalWeights[u]-=l+c,this.totalWeights[d]+=l+c,this.belongings[o]=d,this.counts[u]--,this.counts[d]++,d},i.prototype.move=function(o,l,u){var d=this.belongings[o],c=this.loops[o];this.totalWeights[d]-=l+c,this.totalWeights[u]+=l+c,this.belongings[o]=u;var h=this.counts[d]--===1;this.counts[u]++,h&&(this.unused[this.U++]=d)},i.prototype.computeNodeDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},i.prototype.expensiveIsolate=function(o){var l=this.computeNodeDegree(o);return this.isolate(o,l)},i.prototype.expensiveMove=function(o,l){var u=this.computeNodeDegree(o);this.move(o,u,l)},i.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,f,v,_,b,g,x,m,p;for(h=0,v=this.C;h<v;h++)g=this.belongings[h],g in l||(l[g]=d,o[d]={adj:{},totalWeights:this.totalWeights[g],internalWeights:0},d++),this.belongings[h]=l[g];var y,T;if(this.keepDendrogram){for(y=this.dendrogram[this.level],T=new(r.getPointerArray(d))(u),h=0;h<u;h++)T[h]=this.belongings[y[h]];this.dendrogram.push(T)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,v=this.C;h<v;h++)for(g=this.belongings[h],m=o[g],p=m.adj,m.internalWeights+=this.loops[h],f=this.starts[h],_=this.starts[h+1];f<_;f++){if(b=this.neighborhood[f],x=this.belongings[b],g===x){m.internalWeights+=this.weights[f];continue}x in p||(p[x]=0),p[x]+=this.weights[f]}for(this.C=d,b=0,g=0;g<d;g++){m=o[g],p=m.adj,g=+g,this.totalWeights[g]=m.totalWeights,this.loops[g]=m.internalWeights,this.counts[g]=1,this.starts[g]=b,this.belongings[g]=g;for(x in p)this.neighborhood[b]=+x,this.weights[b]=p[x],c++,b++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},i.prototype.modularity=function(){var o,l,u,d,c,h=0,f=this.M*2,v=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],v[o]+=this.loops[u],d=this.starts[u],c=this.starts[u+1];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(v[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=v[u]/f-Math.pow(this.totalWeights[u]/f,2)*this.resolution;return h},i.prototype.delta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-h*l*this.resolution/(2*c*c)},i.prototype.deltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-(h-l)*l*this.resolution/(2*c*c)},i.prototype.fastDelta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*h*this.resolution/(2*c)},i.prototype.fastDeltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*(h-l)*this.resolution/(2*c)},i.prototype.bounds=function(o){return[this.starts[o],this.starts[o+1]]},i.prototype.project=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},i.prototype.collect=function(o){arguments.length<1&&(o=this.level);var l={},u=this.keepDendrogram?this.dendrogram[o]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)l[this.nodes[d]]=u[d];return l},i.prototype.assign=function(o,l){arguments.length<2&&(l=this.level);var u=this.keepDendrogram?this.dendrogram[l]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)this.graph.setNodeAttribute(this.nodes[d],o,u[d])},i.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:i,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","loops","belongings","totalWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o};function s(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),f=r.getPointerArray(o.order+1),v=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new f(c),this.weights=new v(c),this.loops=new v(o.order),this.starts=new h(o.order+1),this.offsets=new h(o.order),this.belongings=new f(o.order),this.dendrogram=[],this.counts=new f(o.order),this.unused=new f(o.order),this.totalInWeights=new v(o.order),this.totalOutWeights=new v(o.order);var _={},b,g=0,x=0,m=this;o.forEachNode(function(p){m.nodes[g]=p,_[p]=g,x+=o.outDegreeWithoutSelfLoops(p),m.starts[g]=x,x+=o.inDegreeWithoutSelfLoops(p),m.offsets[g]=x,m.belongings[g]=g,m.counts[g]=1,g++}),o.forEachEdge(function(p,y,T,E,A,D,R){if(b=d(p,y,T,E,A,D,R),T=_[T],E=_[E],m.M+=b,T===E)m.loops[T]+=b,m.totalInWeights[T]+=b,m.totalOutWeights[T]+=b;else{m.totalOutWeights[T]+=b,m.totalInWeights[E]+=b;var G=--m.starts[T],k=--m.offsets[E];m.neighborhood[G]=E,m.neighborhood[k]=T,m.weights[G]=b,m.weights[k]=b}}),this.starts[g]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}return s.prototype.bounds=i.prototype.bounds,s.prototype.inBounds=function(o){return[this.offsets[o],this.starts[o+1]]},s.prototype.outBounds=function(o){return[this.starts[o],this.offsets[o]]},s.prototype.project=i.prototype.project,s.prototype.projectIn=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.offsets[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},s.prototype.projectOut=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.offsets[d])).map(function(c){return o.nodes[c]})}),l},s.prototype.isolate=function(o,l,u){var d=this.belongings[o];if(this.counts[d]===1)return d;var c=this.unused[--this.U],h=this.loops[o];return this.totalInWeights[d]-=l+h,this.totalInWeights[c]+=l+h,this.totalOutWeights[d]-=u+h,this.totalOutWeights[c]+=u+h,this.belongings[o]=c,this.counts[d]--,this.counts[c]++,c},s.prototype.move=function(o,l,u,d){var c=this.belongings[o],h=this.loops[o];this.totalInWeights[c]-=l+h,this.totalInWeights[d]+=l+h,this.totalOutWeights[c]-=u+h,this.totalOutWeights[d]+=u+h,this.belongings[o]=d;var f=this.counts[c]--===1;this.counts[d]++,f&&(this.unused[this.U++]=c)},s.prototype.computeNodeInDegree=function(o){var l,u,d,c=0;for(l=this.offsets[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.computeNodeOutDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.offsets[o];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.expensiveMove=function(o,l){var u=this.computeNodeInDegree(o),d=this.computeNodeOutDegree(o);this.move(o,u,d,l)},s.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,f,v,_,b,g,x,m,p,y,T,E,A;for(h=0,v=this.C;h<v;h++)g=this.belongings[h],g in l||(l[g]=d,o[d]={inAdj:{},outAdj:{},totalInWeights:this.totalInWeights[g],totalOutWeights:this.totalOutWeights[g],internalWeights:0},d++),this.belongings[h]=l[g];var D,R;if(this.keepDendrogram){for(D=this.dendrogram[this.level],R=new(r.getPointerArray(d))(u),h=0;h<u;h++)R[h]=this.belongings[D[h]];this.dendrogram.push(R)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,v=this.C;h<v;h++)for(g=this.belongings[h],p=this.offsets[h],m=o[g],E=m.inAdj,A=m.outAdj,m.internalWeights+=this.loops[h],f=this.starts[h],_=this.starts[h+1];f<_;f++){if(b=this.neighborhood[f],x=this.belongings[b],y=f<p,T=y?A:E,g===x){y&&(m.internalWeights+=this.weights[f]);continue}x in T||(T[x]=0),T[x]+=this.weights[f]}for(this.C=d,b=0,g=0;g<d;g++){m=o[g],E=m.inAdj,A=m.outAdj,g=+g,this.totalInWeights[g]=m.totalInWeights,this.totalOutWeights[g]=m.totalOutWeights,this.loops[g]=m.internalWeights,this.counts[g]=1,this.starts[g]=b,this.belongings[g]=g;for(x in A)this.neighborhood[b]=+x,this.weights[b]=A[x],c++,b++;this.offsets[g]=b;for(x in E)this.neighborhood[b]=+x,this.weights[b]=E[x],c++,b++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},s.prototype.modularity=function(){var o,l,u,d,c,h=0,f=this.M,v=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],v[o]+=this.loops[u],d=this.starts[u],c=this.offsets[u];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(v[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=v[u]/f-this.totalInWeights[u]*this.totalOutWeights[u]/Math.pow(f,2)*this.resolution;return h},s.prototype.delta=function(o,l,u,d,c){var h=this.M,f=this.totalInWeights[c],v=this.totalOutWeights[c],_=this.loops[o];return l+=_,u+=_,d/h-(u*f+l*v)*this.resolution/(h*h)},s.prototype.deltaWithOwnCommunity=function(o,l,u,d,c){var h=this.M,f=this.totalInWeights[c],v=this.totalOutWeights[c],_=this.loops[o];return l+=_,u+=_,d/h-(u*(f-l)+l*(v-u))*this.resolution/(h*h)},s.prototype.collect=i.prototype.collect,s.prototype.assign=i.prototype.assign,s.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:s,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","offsets","loops","belongings","totalInWeights","totalOutWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o},qn.UndirectedLouvainIndex=i,qn.DirectedLouvainIndex=s,qn}var Mr,no;function yf(){if(no)return Mr;no=1;var r=Rs(),n=dr(),t=gf(),e=pf(),a=vf(),i=mf().createRandomIndex,s=bf(),o=s.UndirectedLouvainIndex,l=s.DirectedLouvainIndex,u={nodeCommunityAttribute:"community",getEdgeWeight:"weight",fastLocalMoves:!0,randomWalk:!0,resolution:1,rng:Math.random};function d(g,x,m){var p=g.get(x);typeof p>"u"&&(p=0),p+=m,g.set(x,p)}var c=1e-10;function h(g,x,m,p,y){return Math.abs(p-y)<c?g===x?!1:m>g:p>y}function f(g,x,m){var p=new o(x,{getEdgeWeight:m.getEdgeWeight,keepDendrogram:g,resolution:m.resolution}),y=i(m.rng),T=!0,E=!0,A,D,R=new e(Float64Array,p.C),G,k,S,N,z,I,w,P,L,M,H,j,O,V,ee,ce,fe=0,pe=0,De=[],ue,U;for(m.fastLocalMoves&&(G=new a(p.C));T;){if(M=p.C,T=!1,E=!0,m.fastLocalMoves){for(U=0,I=m.randomWalk?y(M):0,w=0;w<M;w++,I++)P=I%M,G.enqueue(P);for(;G.size!==0;){for(P=G.dequeue(),pe++,H=0,R.clear(),A=p.belongings[P],k=p.starts[P],S=p.starts[P+1];k<S;k++)L=p.neighborhood[k],N=p.weights[k],D=p.belongings[L],H+=N,d(R,D,N);for(V=p.fastDeltaWithOwnCommunity(P,H,R.get(A)||0,A),O=A,z=0;z<R.size;z++)D=R.dense[z],D!==A&&(j=R.vals[z],fe++,ce=p.fastDelta(P,H,j,D),ee=h(O,A,D,ce,V),ee&&(V=ce,O=D));if(V<0){if(O=p.isolate(P,H),O===A)continue}else{if(O===A)continue;p.move(P,H,O)}for(T=!0,U++,k=p.starts[P],S=p.starts[P+1];k<S;k++)L=p.neighborhood[k],D=p.belongings[L],D!==O&&G.enqueue(L)}De.push(U)}else for(ue=[],De.push(ue);E;){for(E=!1,U=0,I=m.randomWalk?y(M):0,w=0;w<M;w++,I++){for(P=I%M,pe++,H=0,R.clear(),A=p.belongings[P],k=p.starts[P],S=p.starts[P+1];k<S;k++)L=p.neighborhood[k],N=p.weights[k],D=p.belongings[L],H+=N,d(R,D,N);for(V=p.fastDeltaWithOwnCommunity(P,H,R.get(A)||0,A),O=A,z=0;z<R.size;z++)D=R.dense[z],D!==A&&(j=R.vals[z],fe++,ce=p.fastDelta(P,H,j,D),ee=h(O,A,D,ce,V),ee&&(V=ce,O=D));if(V<0){if(O=p.isolate(P,H),O===A)continue}else{if(O===A)continue;p.move(P,H,O)}E=!0,U++}ue.push(U),T=E||T}T&&p.zoomOut()}var Q={index:p,deltaComputations:fe,nodesVisited:pe,moves:De};return Q}function v(g,x,m){var p=new l(x,{getEdgeWeight:m.getEdgeWeight,keepDendrogram:g,resolution:m.resolution}),y=i(m.rng),T=!0,E=!0,A,D,R=new e(Float64Array,p.C),G,k,S,N,z,I,w,P,L,M,H,j,O,V,ee,ce,fe,pe,De,ue=0,U=0,Q=[],ae,q;for(m.fastLocalMoves&&(G=new a(p.C));T;){if(j=p.C,T=!1,E=!0,m.fastLocalMoves){for(q=0,P=m.randomWalk?y(j):0,L=0;L<j;L++,P++)M=P%j,G.enqueue(M);for(;G.size!==0;){for(M=G.dequeue(),U++,O=0,V=0,R.clear(),A=p.belongings[M],k=p.starts[M],S=p.starts[M+1],N=p.offsets[M];k<S;k++)z=k<N,H=p.neighborhood[k],I=p.weights[k],D=p.belongings[H],z?V+=I:O+=I,d(R,D,I);for(fe=p.deltaWithOwnCommunity(M,O,V,R.get(A)||0,A),ce=A,w=0;w<R.size;w++)D=R.dense[w],D!==A&&(ee=R.vals[w],ue++,De=p.delta(M,O,V,ee,D),pe=h(ce,A,D,De,fe),pe&&(fe=De,ce=D));if(fe<0){if(ce=p.isolate(M,O,V),ce===A)continue}else{if(ce===A)continue;p.move(M,O,V,ce)}for(T=!0,q++,k=p.starts[M],S=p.starts[M+1];k<S;k++)H=p.neighborhood[k],D=p.belongings[H],D!==ce&&G.enqueue(H)}Q.push(q)}else for(ae=[],Q.push(ae);E;){for(E=!1,q=0,P=m.randomWalk?y(j):0,L=0;L<j;L++,P++){for(M=P%j,U++,O=0,V=0,R.clear(),A=p.belongings[M],k=p.starts[M],S=p.starts[M+1],N=p.offsets[M];k<S;k++)z=k<N,H=p.neighborhood[k],I=p.weights[k],D=p.belongings[H],z?V+=I:O+=I,d(R,D,I);for(fe=p.deltaWithOwnCommunity(M,O,V,R.get(A)||0,A),ce=A,w=0;w<R.size;w++)D=R.dense[w],D!==A&&(ee=R.vals[w],ue++,De=p.delta(M,O,V,ee,D),pe=h(ce,A,D,De,fe),pe&&(fe=De,ce=D));if(fe<0){if(ce=p.isolate(M,O,V),ce===A)continue}else{if(ce===A)continue;p.move(M,O,V,ce)}E=!0,q++}ae.push(q),T=E||T}T&&p.zoomOut()}var X={index:p,deltaComputations:ue,nodesVisited:U,moves:Q};return X}function _(g,x,m,p){if(!n(m))throw new Error("graphology-communities-louvain: the given graph is not a valid graphology instance.");var y=t(m);if(y==="mixed")throw new Error("graphology-communities-louvain: cannot run the algorithm on a true mixed graph.");p=r(p,u);var T=0;if(m.size===0){if(g){m.forEachNode(function(k){m.setNodeAttribute(k,p.nodeCommunityAttribute,T++)});return}var E={};return m.forEachNode(function(k){E[k]=T++}),x?{communities:E,count:m.order,deltaComputations:0,dendrogram:null,level:0,modularity:NaN,moves:null,nodesVisited:0,resolution:p.resolution}:E}var A=y==="undirected"?f:v,D=A(x,m,p),R=D.index;if(!x){if(g){R.assign(p.nodeCommunityAttribute);return}return R.collect()}var G={count:R.C,deltaComputations:D.deltaComputations,dendrogram:R.dendrogram,level:R.level,modularity:R.modularity(),moves:D.moves,nodesVisited:D.nodesVisited,resolution:p.resolution};return g?(R.assign(p.nodeCommunityAttribute),G):(G.communities=R.collect(),G)}var b=_.bind(null,!1,!1);return b.assign=_.bind(null,!0,!1),b.detailed=_.bind(null,!1,!0),b.defaults=u,Mr=b,Mr}var xf=yf();const _f=fa(xf);var Wr,ro;function Tf(){if(ro)return Wr;ro=1;var r=0,n=1,t=2,e=3,a=4,i=5,s=6,o=7,l=8,u=9,d=0,c=1,h=2,f=0,v=1,_=2,b=3,g=4,x=5,m=6,p=7,y=8,T=3,E=10,A=3,D=9,R=10;return Wr=function(k,S,N){var z,I,w,P,L,M,H,j,O,V,ee=S.length,ce=N.length,fe=k.adjustSizes,pe=k.barnesHutTheta*k.barnesHutTheta,De,ue,U,Q,ae,q,X,B=[];for(w=0;w<ee;w+=E)S[w+a]=S[w+t],S[w+i]=S[w+e],S[w+t]=0,S[w+e]=0;if(k.outboundAttractionDistribution){for(De=0,w=0;w<ee;w+=E)De+=S[w+s];De/=ee/E}if(k.barnesHutOptimize){var xe=1/0,Ne=-1/0,Ee=1/0,we=-1/0,de,_e,ve;for(w=0;w<ee;w+=E)xe=Math.min(xe,S[w+r]),Ne=Math.max(Ne,S[w+r]),Ee=Math.min(Ee,S[w+n]),we=Math.max(we,S[w+n]);var Te=Ne-xe,Y=we-Ee;for(Te>Y?(Ee-=(Te-Y)/2,we=Ee+Te):(xe-=(Y-Te)/2,Ne=xe+Y),B[0+f]=-1,B[0+v]=(xe+Ne)/2,B[0+_]=(Ee+we)/2,B[0+b]=Math.max(Ne-xe,we-Ee),B[0+g]=-1,B[0+x]=-1,B[0+m]=0,B[0+p]=0,B[0+y]=0,z=1,w=0;w<ee;w+=E)for(I=0,ve=T;;)if(B[I+x]>=0){S[w+r]<B[I+v]?S[w+n]<B[I+_]?de=B[I+x]:de=B[I+x]+D:S[w+n]<B[I+_]?de=B[I+x]+D*2:de=B[I+x]+D*3,B[I+p]=(B[I+p]*B[I+m]+S[w+r]*S[w+s])/(B[I+m]+S[w+s]),B[I+y]=(B[I+y]*B[I+m]+S[w+n]*S[w+s])/(B[I+m]+S[w+s]),B[I+m]+=S[w+s],I=de;continue}else if(B[I+f]<0){B[I+f]=w;break}else{if(B[I+x]=z*D,j=B[I+b]/2,O=B[I+x],B[O+f]=-1,B[O+v]=B[I+v]-j,B[O+_]=B[I+_]-j,B[O+b]=j,B[O+g]=O+D,B[O+x]=-1,B[O+m]=0,B[O+p]=0,B[O+y]=0,O+=D,B[O+f]=-1,B[O+v]=B[I+v]-j,B[O+_]=B[I+_]+j,B[O+b]=j,B[O+g]=O+D,B[O+x]=-1,B[O+m]=0,B[O+p]=0,B[O+y]=0,O+=D,B[O+f]=-1,B[O+v]=B[I+v]+j,B[O+_]=B[I+_]-j,B[O+b]=j,B[O+g]=O+D,B[O+x]=-1,B[O+m]=0,B[O+p]=0,B[O+y]=0,O+=D,B[O+f]=-1,B[O+v]=B[I+v]+j,B[O+_]=B[I+_]+j,B[O+b]=j,B[O+g]=B[I+g],B[O+x]=-1,B[O+m]=0,B[O+p]=0,B[O+y]=0,z+=4,S[B[I+f]+r]<B[I+v]?S[B[I+f]+n]<B[I+_]?de=B[I+x]:de=B[I+x]+D:S[B[I+f]+n]<B[I+_]?de=B[I+x]+D*2:de=B[I+x]+D*3,B[I+m]=S[B[I+f]+s],B[I+p]=S[B[I+f]+r],B[I+y]=S[B[I+f]+n],B[de+f]=B[I+f],B[I+f]=-1,S[w+r]<B[I+v]?S[w+n]<B[I+_]?_e=B[I+x]:_e=B[I+x]+D:S[w+n]<B[I+_]?_e=B[I+x]+D*2:_e=B[I+x]+D*3,de===_e)if(ve--){I=de;continue}else{ve=T;break}B[_e+f]=w;break}}if(k.barnesHutOptimize)for(ue=k.scalingRatio,w=0;w<ee;w+=E)for(I=0;;)if(B[I+x]>=0)if(q=Math.pow(S[w+r]-B[I+p],2)+Math.pow(S[w+n]-B[I+y],2),V=B[I+b],4*V*V/q<pe){if(U=S[w+r]-B[I+p],Q=S[w+n]-B[I+y],fe===!0?q>0?(X=ue*S[w+s]*B[I+m]/q,S[w+t]+=U*X,S[w+e]+=Q*X):q<0&&(X=-ue*S[w+s]*B[I+m]/Math.sqrt(q),S[w+t]+=U*X,S[w+e]+=Q*X):q>0&&(X=ue*S[w+s]*B[I+m]/q,S[w+t]+=U*X,S[w+e]+=Q*X),I=B[I+g],I<0)break;continue}else{I=B[I+x];continue}else{if(M=B[I+f],M>=0&&M!==w&&(U=S[w+r]-S[M+r],Q=S[w+n]-S[M+n],q=U*U+Q*Q,fe===!0?q>0?(X=ue*S[w+s]*S[M+s]/q,S[w+t]+=U*X,S[w+e]+=Q*X):q<0&&(X=-ue*S[w+s]*S[M+s]/Math.sqrt(q),S[w+t]+=U*X,S[w+e]+=Q*X):q>0&&(X=ue*S[w+s]*S[M+s]/q,S[w+t]+=U*X,S[w+e]+=Q*X)),I=B[I+g],I<0)break;continue}else for(ue=k.scalingRatio,P=0;P<ee;P+=E)for(L=0;L<P;L+=E)U=S[P+r]-S[L+r],Q=S[P+n]-S[L+n],fe===!0?(q=Math.sqrt(U*U+Q*Q)-S[P+l]-S[L+l],q>0?(X=ue*S[P+s]*S[L+s]/q/q,S[P+t]+=U*X,S[P+e]+=Q*X,S[L+t]-=U*X,S[L+e]-=Q*X):q<0&&(X=100*ue*S[P+s]*S[L+s],S[P+t]+=U*X,S[P+e]+=Q*X,S[L+t]-=U*X,S[L+e]-=Q*X)):(q=Math.sqrt(U*U+Q*Q),q>0&&(X=ue*S[P+s]*S[L+s]/q/q,S[P+t]+=U*X,S[P+e]+=Q*X,S[L+t]-=U*X,S[L+e]-=Q*X));for(O=k.gravity/k.scalingRatio,ue=k.scalingRatio,w=0;w<ee;w+=E)X=0,U=S[w+r],Q=S[w+n],q=Math.sqrt(Math.pow(U,2)+Math.pow(Q,2)),k.strongGravityMode?q>0&&(X=ue*S[w+s]*O):q>0&&(X=ue*S[w+s]*O/q),S[w+t]-=U*X,S[w+e]-=Q*X;for(ue=1*(k.outboundAttractionDistribution?De:1),H=0;H<ce;H+=A)P=N[H+d],L=N[H+c],j=N[H+h],ae=Math.pow(j,k.edgeWeightInfluence),U=S[P+r]-S[L+r],Q=S[P+n]-S[L+n],fe===!0?(q=Math.sqrt(U*U+Q*Q)-S[P+l]-S[L+l],k.linLogMode?k.outboundAttractionDistribution?q>0&&(X=-ue*ae*Math.log(1+q)/q/S[P+s]):q>0&&(X=-ue*ae*Math.log(1+q)/q):k.outboundAttractionDistribution?q>0&&(X=-ue*ae/S[P+s]):q>0&&(X=-ue*ae)):(q=Math.sqrt(Math.pow(U,2)+Math.pow(Q,2)),k.linLogMode?k.outboundAttractionDistribution?q>0&&(X=-ue*ae*Math.log(1+q)/q/S[P+s]):q>0&&(X=-ue*ae*Math.log(1+q)/q):k.outboundAttractionDistribution?(q=1,X=-ue*ae/S[P+s]):(q=1,X=-ue*ae)),q>0&&(S[P+t]+=U*X,S[P+e]+=Q*X,S[L+t]-=U*X,S[L+e]-=Q*X);var se,ie,ne,ge,Le,Ye;if(fe===!0)for(w=0;w<ee;w+=E)S[w+u]!==1&&(se=Math.sqrt(Math.pow(S[w+t],2)+Math.pow(S[w+e],2)),se>R&&(S[w+t]=S[w+t]*R/se,S[w+e]=S[w+e]*R/se),ie=S[w+s]*Math.sqrt((S[w+a]-S[w+t])*(S[w+a]-S[w+t])+(S[w+i]-S[w+e])*(S[w+i]-S[w+e])),ne=Math.sqrt((S[w+a]+S[w+t])*(S[w+a]+S[w+t])+(S[w+i]+S[w+e])*(S[w+i]+S[w+e]))/2,ge=.1*Math.log(1+ne)/(1+Math.sqrt(ie)),Le=S[w+r]+S[w+t]*(ge/k.slowDown),S[w+r]=Le,Ye=S[w+n]+S[w+e]*(ge/k.slowDown),S[w+n]=Ye);else for(w=0;w<ee;w+=E)S[w+u]!==1&&(ie=S[w+s]*Math.sqrt((S[w+a]-S[w+t])*(S[w+a]-S[w+t])+(S[w+i]-S[w+e])*(S[w+i]-S[w+e])),ne=Math.sqrt((S[w+a]+S[w+t])*(S[w+a]+S[w+t])+(S[w+i]+S[w+e])*(S[w+i]+S[w+e]))/2,ge=S[w+o]*Math.log(1+ne)/(1+Math.sqrt(ie)),S[w+o]=Math.min(1,Math.sqrt(ge*(Math.pow(S[w+t],2)+Math.pow(S[w+e],2))/(1+Math.sqrt(ie)))),Le=S[w+r]+S[w+t]*(ge/k.slowDown),S[w+r]=Le,Ye=S[w+n]+S[w+e]*(ge/k.slowDown),S[w+n]=Ye);return{}},Wr}var yt={},ao;function Sf(){if(ao)return yt;ao=1;var r=10,n=3;return yt.assign=function(t){t=t||{};var e=Array.prototype.slice.call(arguments).slice(1),a,i,s;for(a=0,s=e.length;a<s;a++)if(e[a])for(i in e[a])t[i]=e[a][i];return t},yt.validateSettings=function(t){return"linLogMode"in t&&typeof t.linLogMode!="boolean"?{message:"the `linLogMode` setting should be a boolean."}:"outboundAttractionDistribution"in t&&typeof t.outboundAttractionDistribution!="boolean"?{message:"the `outboundAttractionDistribution` setting should be a boolean."}:"adjustSizes"in t&&typeof t.adjustSizes!="boolean"?{message:"the `adjustSizes` setting should be a boolean."}:"edgeWeightInfluence"in t&&typeof t.edgeWeightInfluence!="number"?{message:"the `edgeWeightInfluence` setting should be a number."}:"scalingRatio"in t&&!(typeof t.scalingRatio=="number"&&t.scalingRatio>=0)?{message:"the `scalingRatio` setting should be a number >= 0."}:"strongGravityMode"in t&&typeof t.strongGravityMode!="boolean"?{message:"the `strongGravityMode` setting should be a boolean."}:"gravity"in t&&!(typeof t.gravity=="number"&&t.gravity>=0)?{message:"the `gravity` setting should be a number >= 0."}:"slowDown"in t&&!(typeof t.slowDown=="number"||t.slowDown>=0)?{message:"the `slowDown` setting should be a number >= 0."}:"barnesHutOptimize"in t&&typeof t.barnesHutOptimize!="boolean"?{message:"the `barnesHutOptimize` setting should be a boolean."}:"barnesHutTheta"in t&&!(typeof t.barnesHutTheta=="number"&&t.barnesHutTheta>=0)?{message:"the `barnesHutTheta` setting should be a number >= 0."}:null},yt.graphToByteArrays=function(t,e){var a=t.order,i=t.size,s={},o,l=new Float32Array(a*r),u=new Float32Array(i*n);return o=0,t.forEachNode(function(d,c){s[d]=o,l[o]=c.x,l[o+1]=c.y,l[o+2]=0,l[o+3]=0,l[o+4]=0,l[o+5]=0,l[o+6]=1,l[o+7]=1,l[o+8]=c.size||1,l[o+9]=c.fixed?1:0,o+=r}),o=0,t.forEachEdge(function(d,c,h,f,v,_,b){var g=s[h],x=s[f],m=e(d,c,h,f,v,_,b);l[g+6]+=m,l[x+6]+=m,u[o]=g,u[o+1]=x,u[o+2]=m,o+=n}),{nodes:l,edges:u}},yt.assignLayoutChanges=function(t,e,a){var i=0;t.updateEachNodeAttributes(function(s,o){return o.x=e[i],o.y=e[i+1],i+=r,a?a(s,o):o})},yt.readGraphPositions=function(t,e){var a=0;t.forEachNode(function(i,s){e[a]=s.x,e[a+1]=s.y,a+=r})},yt.collectLayoutChanges=function(t,e,a){for(var i=t.nodes(),s={},o=0,l=0,u=e.length;o<u;o+=r){if(a){var d=Object.assign({},t.getNodeAttributes(i[l]));d.x=e[o],d.y=e[o+1],d=a(i[l],d),s[i[l]]={x:d.x,y:d.y}}else s[i[l]]={x:e[o],y:e[o+1]};l++}return s},yt.createWorker=function(e){var a=window.URL||window.webkitURL,i=e.toString(),s=a.createObjectURL(new Blob(["("+i+").call(this);"],{type:"text/javascript"})),o=new Worker(s);return a.revokeObjectURL(s),o},yt}var Br,io;function Ef(){return io||(io=1,Br={linLogMode:!1,outboundAttractionDistribution:!1,adjustSizes:!1,edgeWeightInfluence:1,scalingRatio:1,strongGravityMode:!1,gravity:1,slowDown:1,barnesHutOptimize:!1,barnesHutTheta:.5}),Br}var Or,oo;function wf(){if(oo)return Or;oo=1;var r=dr(),n=Cs().createEdgeWeightGetter,t=Tf(),e=Sf(),a=Ef();function i(l,u,d){if(!r(u))throw new Error("graphology-layout-forceatlas2: the given graph is not a valid graphology instance.");typeof d=="number"&&(d={iterations:d});var c=d.iterations;if(typeof c!="number")throw new Error("graphology-layout-forceatlas2: invalid number of iterations.");if(c<=0)throw new Error("graphology-layout-forceatlas2: you should provide a positive number of iterations.");var h=n("getEdgeWeight"in d?d.getEdgeWeight:"weight").fromEntry,f=typeof d.outputReducer=="function"?d.outputReducer:null,v=e.assign({},a,d.settings),_=e.validateSettings(v);if(_)throw new Error("graphology-layout-forceatlas2: "+_.message);var b=e.graphToByteArrays(u,h),g;for(g=0;g<c;g++)t(v,b.nodes,b.edges);if(l){e.assignLayoutChanges(u,b.nodes,f);return}return e.collectLayoutChanges(u,b.nodes)}function s(l){var u=typeof l=="number"?l:l.order;return{barnesHutOptimize:u>2e3,strongGravityMode:!0,gravity:.05,scalingRatio:10,slowDown:1+Math.log(u)}}var o=i.bind(null,!1);return o.assign=i.bind(null,!0),o.inferSettings=s,Or=o,Or}var Af=wf();const Rf=fa(Af);function ks(r){let n=2166136261;for(let t=0;t<r.length;t+=1)n^=r.charCodeAt(t),n=Math.imul(n,16777619);return(n>>>0)/4294967295}function Ur(r,n=14){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function Df(r,n){if(n.length<2)return!1;const t=new Map;for(const i of r)i.domain_id&&t.set(i.domain_id,(t.get(i.domain_id)??0)+1);if(t.size<2)return!1;let e=0,a=0;for(const i of t.values())i>=3&&(e+=1),i<=1&&(a+=1);return e<2?!1:a<=Math.max(4,Math.floor(t.size*.4))}function Cf(r,n,t){const e=new Map;for(const d of n)e.set(d.id,d);const a=[],i=[];for(const d of n)r.hasNode(d.id)&&(r.degree(d.id)>0?a.push(d.id):i.push(d.id));const s={},o={},l=[];if(Df(n.map(d=>({domain_id:d.domainId??null})),t)){const d=new Map,c=new Map;t.forEach((v,_)=>{d.set(v.id,_%6),c.set(v.id,v.name)});const h=new Map;for(const v of n){if(!r.hasNode(v.id))continue;const _=v.domainId&&c.has(v.domainId)?v.domainId:"unassigned",b=d.get(_)??5;s[v.id]=_,o[v.id]=b,h.set(_,(h.get(_)??0)+1)}return[...h.entries()].sort((v,_)=>_[1]-v[1]).forEach(([v,_],b)=>{l.push({id:v,label:v==="unassigned"?"未归类概念":c.get(v)??v,paletteIdx:d.get(v)??b%6,count:_,source:"domain",isIsolatedGroup:!1})}),{communities:l,nodeCommunityId:s,nodePaletteIdx:o,connectedCount:a.length,isolatedCount:i.length}}if(a.length>0){const d=new Set(a),c=new Re({type:"undirected",multi:!1});for(const m of a)c.addNode(m);r.forEachEdge((m,p,y,T)=>{d.has(y)&&d.has(T)&&y!==T&&(c.hasEdge(y,T)||c.addEdge(y,T))});let h={};if(c.size>0)try{h=_f(c,{resolution:.9,randomWalk:!1})}catch{h={}}const f=new Map;for(const m of a){const p=h[m]??0,y=f.get(p)??[];y.push(m),f.set(p,y)}const v=[...f.entries()].sort((m,p)=>p[1].length-m[1].length),_=v.length>10,b=new Map;let g=0;for(const[,m]of v)if(_&&(m.length<=4||g>=10)){const p=e.get(m[0]),y=p?.sourceGraphId||"misc",T=p?.sourceGraphTitle,E=`louvain-micro-${y}`,A=b.get(E);A?A.members.push(...m):b.set(E,{members:[...m],fallbackLabel:T?`${Ur(T,11)} · 关联片段`:"关联微簇"})}else{const p=`louvain-${g}`;g+=1,b.set(p,{members:[...m]})}[...b.entries()].sort((m,p)=>p[1].members.length-m[1].members.length).forEach(([m,p],y)=>{const T=y%6;let E=p.fallbackLabel||`主题簇 ${y+1}`;if(!p.fallbackLabel){let A=-1;for(const D of p.members){const R=e.get(D),G=r.degree(D)*3+(R?.mentions??1);G>A&&R?.label&&(A=G,E=`${Ur(R.label,12)} 簇`)}}for(const A of p.members)s[A]=m,o[A]=T;l.push({id:m,label:E,paletteIdx:T,count:p.members.length,source:"louvain",isIsolatedGroup:!1})})}if(i.length>0){const d=new Map;for(const f of i){const v=e.get(f),_=v?.sourceGraphId||"unassigned",b=v?.sourceGraphTitle?`${Ur(v.sourceGraphTitle,12)} · 待连线`:"待连线概念",g=d.get(_);g?g.members.push(f):d.set(_,{title:b,members:[f]})}const c=[...d.entries()].sort((f,v)=>v[1].members.length-f[1].members.length),h=l.length;c.forEach(([f,v],_)=>{const b=`isolated-${f}`,g=(h+_)%6;for(const x of v.members)s[x]=b,o[x]=g;l.push({id:b,label:v.title,paletteIdx:g,count:v.members.length,source:"isolated",isIsolatedGroup:!0})})}return{communities:l,nodeCommunityId:s,nodePaletteIdx:o,connectedCount:a.length,isolatedCount:i.length}}function kf(r,n,t,e=10){if(n.length<2)return;const a=n.reduce((i,s)=>Math.max(i,2*(t.get(s)??6)),1);for(let i=0;i<e;i+=1){let s=!1;const o=new Map;for(const l of n){const u=r.get(l),d=t.get(l)??6,c=Math.floor(u.x/a),h=Math.floor(u.y/a);for(let _=c-1;_<=c+1;_+=1){const b=o.get(_);if(b)for(let g=h-1;g<=h+1;g+=1){const x=b.get(g);if(x)for(const m of x){const p=r.get(m),y=t.get(m)??6,T=d+y;let E=p.x-u.x,A=p.y-u.y,D=E*E+A*A;if(D>=T*T)continue;if(s=!0,D<1e-6){const N=ks(`${l}:${m}`)*Math.PI*2;E=Math.cos(N)*.1,A=Math.sin(N)*.1,D=E*E+A*A}const R=Math.sqrt(D),G=(T-R)*.48,k=E/R,S=A/R;u.x-=k*G,u.y-=S*G,p.x+=k*G,p.y+=S*G}}}let f=o.get(c);f||o.set(c,f=new Map);const v=f.get(h);v?v.push(l):f.set(h,[l])}if(!s)break}}function so(r,n){const t=r.nodes();if(t.length===0)return 100;if(t.length===1)return r.setNodeAttribute(t[0],"x",0),r.setNodeAttribute(t[0],"y",0),60;const e=new Set,a=[],i=[];for(const m of t){if(e.has(m))continue;if(r.degree(m)===0){e.add(m),i.push(m);continue}const p=[],y=[m];e.add(m);for(let T=0;T<y.length;T+=1){const E=y[T];p.push(E);for(const A of r.neighbors(E))e.has(A)||(e.add(A),y.push(A))}a.push(p)}a.sort((m,p)=>p.length-m.length);const s=[],o=new Map,l=Math.PI*(3-Math.sqrt(5));let u=0,d=0,c=0,h=0,f=0;for(const m of a){const p=new Map,y=new Map;if(m.length===2)p.set(m[0],{x:-12,y:0}),p.set(m[1],{x:12,y:0});else{const S=new Re({type:"undirected",multi:!1}),N=new Map;for(const w of m){const P=n[w]||"default";N.has(P)||N.set(P,N.size)}const z=Math.max(1,N.size);m.forEach((w,P)=>{const L=r.degree(w),M=n[w]||"default",j=(N.get(M)??0)/z*Math.PI*2,O=10+Math.sqrt(P+1)*11,V=j+P*l*.35+ks(w)*.4;S.addNode(w,{x:Math.cos(V)*O,y:Math.sin(V)*O}),y.set(w,6.2+Math.min(8,Math.sqrt(L)*2.1))});for(const w of m)r.forEachNeighbor(w,P=>{w<P&&S.addEdge(w,P)});const I=m.length>=500?72:m.length>120?130:m.length>35?160:180;Rf.assign(S,{iterations:I,settings:{gravity:m.length<=14?1.15:.72,scalingRatio:m.length<=14?12:15+Math.sqrt(m.length)*1.8,barnesHutOptimize:m.length>90,strongGravityMode:!1,slowDown:1.5,adjustSizes:!1,outboundAttractionDistribution:!0}}),S.forEachNode((w,P)=>{p.set(w,{x:Number.isFinite(P.x)?P.x:0,y:Number.isFinite(P.y)?P.y:0})}),kf(p,m,y,m.length>100?8:14)}let T=0,E=0;for(const S of p.values())T+=S.x,E+=S.y;const A=T/m.length,D=E/m.length;let R=14;for(const S of p.values()){S.x-=A,S.y-=D;const N=Math.hypot(S.x,S.y)+9;N>R&&(R=N)}let G=0,k=0;if(a.length>=64&&s.length){(f===h||R>c)&&(c=R,d=u+c+16,h=Math.max(1,Math.floor(Math.PI/Math.asin((c+8)/d))),f=0);const S=f++*2*Math.PI/h+l;G=Math.cos(S)*d,k=Math.sin(S)*d}else if(s.length>0){const S=m.length<=2?12:16,N=s[0].radius,z=Math.max(18,Math.min(34,N*.14));let I=!1;for(let w=1;w<=4500;w+=1){const P=w*l+s.length*.37,L=R+S+Math.sqrt(w)*z,M=Math.cos(P)*L,H=Math.sin(P)*L;let j=!1;for(const O of s){const V=O.radius+R+S;if(Math.hypot(M-O.cx,H-O.cy)<V){j=!0;break}}if(!j){G=M,k=H,I=!0;break}}if(!I){let w=N;for(const M of s){const H=Math.hypot(M.cx,M.cy)+M.radius;H>w&&(w=H)}const P=s.length*l,L=w+R+S;G=Math.cos(P)*L,k=Math.sin(P)*L}}if(m.length===2&&(G!==0||k!==0)){const S=Math.atan2(k,G)+Math.PI/2;p.set(m[0],{x:Math.cos(S)*10,y:Math.sin(S)*10}),p.set(m[1],{x:-Math.cos(S)*10,y:-Math.sin(S)*10})}u=Math.max(u,Math.hypot(G,k)+R),s.push({cx:G,cy:k,radius:R});for(const[S,N]of p.entries())o.set(S,{x:G+N.x,y:k+N.y})}let v=0;if(o.size>0){let m=1/0,p=-1/0,y=1/0,T=-1/0;for(const D of o.values())D.x<m&&(m=D.x),D.x>p&&(p=D.x),D.y<y&&(y=D.y),D.y>T&&(T=D.y);const E=(m+p)/2,A=(y+T)/2;for(const D of o.values()){D.x-=E,D.y-=A;const R=Math.hypot(D.x,D.y);R>v&&(v=R)}}if(i.length>0){const m=new Map;for(const y of i){const T=n[y]||"isolated-unassigned",E=m.get(T)??[];E.push(y),m.set(T,E)}const p=[...m.entries()].sort((y,T)=>T[1].length-y[1].length);if(o.size===0){let y=0;for(const[,T]of p)for(const E of T){const A=14+Math.sqrt(y+1)*14,D=y*l;o.set(E,{x:Math.cos(D)*A,y:Math.sin(D)*A}),y+=1}}else{let y=Math.max(v+36,70),T=Math.floor(Math.PI*2*y/18),E=0;for(const[,A]of p){for(const D of A){E>=T&&(y+=18,T=Math.floor(Math.PI*2*y/18),E=0);const R=-Math.PI*.75+E++*Math.PI*2/T;o.set(D,{x:Math.cos(R)*y,y:Math.sin(R)*y})}E+=1}}}let _=1/0,b=-1/0,g=1/0,x=-1/0;for(const[m,p]of o.entries())r.setNodeAttribute(m,"x",p.x),r.setNodeAttribute(m,"y",p.y),p.x<_&&(_=p.x),p.x>b&&(b=p.x),p.y<g&&(g=p.y),p.y>x&&(x=p.y);return Number.isFinite(_)&&Number.isFinite(b)?Math.max(24,b-_,x-g):100}function Lf(r,n){const t=r.nodes(),e=[];return r.forEachEdge((a,i,s,o)=>e.push([s,o])),{ids:t,groups:t.map(a=>n[a]??""),edges:e}}function lo(r,n,t){return!t||!Number.isFinite(t.span)||t.span<=0||!(t.positions instanceof Float64Array)||t.positions.length!==n.length*2||!t.positions.every(Number.isFinite)||n.length!==r.order||!n.every(e=>r.hasNode(e))?!1:(n.forEach((e,a)=>{r.setNodeAttribute(e,"x",t.positions[2*a]),r.setNodeAttribute(e,"y",t.positions[2*a+1])}),!0)}function uo(r,n){return typeof r=="number"?r:(Se(r)==="object"&&r!==null&&"attribute"in r,n)}function Pf(r){var n={},t=n.cornerRadius,e=n.rotation,a=uo(t,0),i=uo(e,0),s=`
`.concat(os,`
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
`);return{name:"diamond",glsl:s,uniforms:[{name:"u_cornerRadius",type:"float",value:a},{name:"u_rotation",type:"float",value:i}],inradiusFactor:Math.SQRT1_2}}function If(r){var n={},t=n.segments,e=t===void 0?16:t,a=`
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
`;return{name:"curved",segments:e,glsl:a,uniforms:[],attributes:[{name:"curvature",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{curvature:{type:"number",default:0}},spread:{variable:"curvature",compute:function(s,o,l){return(s-(o-1)/2)*l}}}}function Ff(r){var n=r??{},t=n.lengthRatio,e=t===void 0?5:t,a=n.widthRatio,i=a===void 0?4:a,s=n.margin,o=s===void 0?0:s,l=`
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
`;return{name:"arrow",glsl:l,length:e,widthFactor:i,margin:o,uniforms:[],attributes:[]}}function sa(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function Nf(r){if(Array.isArray(r))return sa(r)}function Gf(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function zf(r,n){if(r){if(typeof r=="string")return sa(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?sa(r,n):void 0}}function Mf(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Qt(r){return Nf(r)||Gf(r)||zf(r)||Mf()}function ir(r){"@babel/helpers - typeof";return ir=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},ir(r)}function la(r){return ir(r)==="object"&&r!==null&&"attribute"in r}function Ls(r){return typeof r=="string"}function tr(r){return ir(r)==="object"&&r!==null&&"attribute"in r}function Wf(r){var n=r.filter(function(b){return b.fill}).length,t=Ge(n||1),e=r.flatMap(function(b,g){if(b.fill)return[];var x=b.size,m=b.mode,p=m==="pixels",y;return tr(x)?y="v_borderSize_".concat(g+1):y=Ge(typeof x=="number"?x:0),p?["  float borderSize_".concat(g+1," = ").concat(y," * context.pixelToUV;")]:["  float borderSize_".concat(g+1," = context.shapeHalfSize * ").concat(y,";")]}).join(`
`),a=r.flatMap(function(b,g){return b.fill?[]:["borderSize_".concat(g+1)]}).join(" + "),i=a||"0.0",s=r.flatMap(function(b,g){return b.fill?["  float borderSize_".concat(g+1," = fillBorderSize;")]:[]}).join(`
`),o=r.map(function(b,g){return"  float boundary_".concat(g+1," = boundary_").concat(g," - borderSize_").concat(g+1,";")}).join(`
`),l=r.map(function(b,g){var x=b.color;return la(x)?"  vec4 borderColor_".concat(g+1," = v_borderColor_").concat(g+1,";"):"  vec4 borderColor_".concat(g+1," = u_borderColor_").concat(g+1,";")}).join(`
`),u=r.map(function(b,g){return"  borderColor_".concat(g+1,`.a *= bias;
  if (borderSize_`).concat(g+1," <= 2.0 * context.aaWidth) { borderColor_").concat(g+1," = ").concat(g===0?"borderColor_1":"borderColor_".concat(g),"; }")}).join(`
`),d=r.map(function(b,g){return g===0?`if (context.sdf > boundary_1) {
    color = borderColor_1;
  } else `:"if (context.sdf > boundary_".concat(g,` - 2.0 * context.aaWidth) {
    color = mix(borderColor_`).concat(g+1,", borderColor_").concat(g,", (context.sdf - boundary_").concat(g,` + 2.0 * context.aaWidth) / (2.0 * context.aaWidth));
  } else if (context.sdf > boundary_`).concat(g+1,`) {
    color = borderColor_`).concat(g+1,`;
  } else `)}).join(""),c=[].concat(Qt(r.flatMap(function(b,g){var x=b.color;return la(x)?["vec4 v_borderColor_".concat(g+1)]:[]})),Qt(r.flatMap(function(b,g){var x=b.size;return tr(x)?["float v_borderSize_".concat(g+1)]:[]}))),h=r.flatMap(function(b,g){var x=b.color;return Ls(x)?["vec4 u_borderColor_".concat(g+1)]:[]}),f=[].concat(Qt(c),Qt(h)).join(", "),v=tr(r[0].size),_=`
vec4 layer_border(`.concat(f,`) {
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
`);return _}function Bf(r){var n,t=(n=r?.borders)!==null&&n!==void 0?n:[];if(t.length===0)return{name:"border",uniforms:[],attributes:[],glsl:"vec4 layer_border() { return vec4(0.0); }"};var e=WebGL2RenderingContext,a=e.UNSIGNED_BYTE,i=e.FLOAT,s=t.flatMap(function(l,u){var d=l.color;return Ls(d)?[{name:"u_borderColor_".concat(u+1),type:"vec4",value:Ru(d)}]:[]}),o=[].concat(Qt(t.flatMap(function(l,u){var d=l.color;return la(d)?[{name:"borderColor_".concat(u+1),size:4,type:a,normalized:!0,source:d.attribute,defaultValue:d.default}]:[]})),Qt(t.flatMap(function(l,u){var d=l.size;return tr(d)?[{name:"borderSize_".concat(u+1),size:1,type:i,source:d.attribute,defaultValue:d.default}]:[]})));return{name:"border",uniforms:s,attributes:o,glsl:Wf(t)}}function ua(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function Of(r){if(Array.isArray(r))return ua(r)}function Uf(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function Ps(r,n){if(r){if(typeof r=="string")return ua(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?ua(r,n):void 0}}function jf(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function co(r){return Of(r)||Uf(r)||Ps(r)||jf()}function Is(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function Hf(r,n){if(typeof r!="object"||!r)return r;var t=r[Symbol.toPrimitive];if(t!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return(n==="string"?String:Number)(r)}function Fs(r){var n=Hf(r,"string");return typeof n=="symbol"?n:n+""}function $f(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,Fs(e.key),e)}}function Ns(r,n,t){return n&&$f(r.prototype,n),Object.defineProperty(r,"prototype",{writable:!1}),r}function or(r){return or=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},or(r)}function Gs(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(Gs=function(){return!!r})()}function Vf(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function qf(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return Vf(r)}function zs(r,n,t){return n=or(n),qf(r,Gs()?Reflect.construct(n,t||[],or(r).constructor):n.apply(r,t))}function da(r,n){return da=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},da(r,n)}function Ms(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&da(r,n)}function Xf(){var r=`#version 300 es
in vec2 a_position;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
  `;return r}var ca=[-1,1,1,1,-1,-1,1,-1],Yf=new Float32Array(ca),Kf=(function(r){function n(t,e,a){var i;Is(this,n),i=zs(this,n,[t,e,a]),i.verticesCount=ca.length/2;var s=i.normalProgram.buffer;return t.bindBuffer(t.ARRAY_BUFFER,s),t.bufferData(t.ARRAY_BUFFER,Yf,t.STATIC_DRAW),t.bindBuffer(t.ARRAY_BUFFER,null),i}return Ms(n,r),Ns(n,[{key:"getDefinition",value:function(){var e=this.getCustomLayerDefinition(),a=e.FRAGMENT_SHADER_SOURCE,i=e.CAMERA_UNIFORMS,s=e.DATA_UNIFORMS;return{UNIFORMS:[].concat(co(i),co(s)),FRAGMENT_SHADER_SOURCE:a,VERTEX_SHADER_SOURCE:Xf(),VERTICES:4,METHOD:WebGL2RenderingContext.TRIANGLE_STRIP,ATTRIBUTES:[{name:"a_position",size:2,type:WebGL2RenderingContext.FLOAT}]}}},{key:"hasNothingToRender",value:function(){return!1}},{key:"setUniforms",value:function(e,a){this.setCameraUniforms(e,a)}},{key:"cacheData",value:function(){var e=this.normalProgram.gl;e.useProgram(this.normalProgram.program),this.cacheDataUniforms(this.normalProgram)}},{key:"render",value:function(e){this.bindProgram(this.normalProgram),this.renderProgram(e,this.normalProgram),this.unbindProgram(this.normalProgram)}},{key:"drawWebGL",value:function(e,a){var i=a.gl;i.drawArrays(e,0,ca.length/2)}},{key:"bindProgram",value:function(e){var a=this,i=e.gl,s=e.buffer;i.bindBuffer(i.ARRAY_BUFFER,s);var o=0;this.ATTRIBUTES.forEach(function(l){return o+=a.bindAttribute(l,e,o)})}}])})(Pt),Zf=0;function Qf(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:"webgl-layer-".concat(Zf++);return n.addCustomLayerProgram(e,r,function(a){return new t(a,null,n)}),function(){return n.removeCustomLayerProgram(e)}}function Jf(r,n,t){return(n=Fs(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function eg(r){if(Array.isArray(r))return r}function tg(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n!==0)for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function ng(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function ho(r,n){return eg(r)||tg(r,n)||Ps(r,n)||ng()}function fo(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function go(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?fo(Object(t),!0).forEach(function(e){Jf(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):fo(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function rg(){return`#version 300 es
precision mediump float;

uniform vec4 u_color;

out vec4 fragColor;

void main() {
  // Premultiply alpha to match sigma's (ONE, ONE_MINUS_SRC_ALPHA) blend mode
  fragColor = vec4(u_color.rgb * u_color.a, u_color.a);
}
`}var ag={color:"rgba(255, 255, 255, 0.5)"};function ig(r){var n=go(go({},ag),r||{}),t=n.color,e=Ut(t),a=ho(e,4),i=a[0],s=a[1],o=a[2],l=a[3],u=(function(d){function c(){return Is(this,c),zs(this,c,arguments)}return Ms(c,d),Ns(c,[{key:"getCustomLayerDefinition",value:function(){return{FRAGMENT_SHADER_SOURCE:rg(),DATA_UNIFORMS:[],CAMERA_UNIFORMS:["u_color"]}}},{key:"cacheDataUniforms",value:function(f){}},{key:"setCameraUniforms",value:function(f,v){var _=v.gl,b=v.uniformLocations;_.uniform4f(b.u_color,i/255,s/255,o/255,l/255)}}])})(Kf);return u.setColor=function(d){var c=Ut(d),h=ho(c,4);i=h[0],s=h[1],o=h[2],l=h[3]},u}const po={0:"#1e56a0",1:"#0f766e",2:"#d97706",3:"#7c3aed",4:"#0284c7",5:"#be185d"},vo={0:"#60a5fa",1:"#34d399",2:"#fbbf24",3:"#c4b5fd",4:"#38bdf8",5:"#fb7185"},nr={directed:"#3b82f6",undirected:"#8b5cf6"},jr='Inter, "Noto Sans SC", "PingFang SC", system-ui, sans-serif',og=new Set(["prerequisite","causality","causal","depends_on","depends","supports","support","derives","extends","part_of","contains","precedes","leads_to","explains","example"]);function sg(r,n){return typeof n=="boolean"?n:r?og.has(r.toLowerCase()):!1}function mo(r){return r.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}function lg(r,n=18){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function Xn(r,n){return r<=36?{tier:0,labelDensity:1.4,labelRenderedSizeThreshold:3}:n>=.85?{tier:1,labelDensity:.24,labelRenderedSizeThreshold:r>100?9:6}:n>=.48?{tier:2,labelDensity:.78,labelRenderedSizeThreshold:5.5}:{tier:3,labelDensity:2,labelRenderedSizeThreshold:2.5}}const ug={hub:"跨资料枢纽",settled:"已沉淀",collected:"已收录"};function Hr(r,n){return r>=2||n>=3?"hub":"collected"}function $r(r,n,t,e){return[r||void 0,ug[n],`${t} 次出现`,e>0?`${e} 条连线`:void 0].filter(Boolean).join(" · ")}function Vr(r,n){switch(r){case"hub":return{borderColor:n?"#fbbf24":"#d97706",borderSize:.19,dotColor:n?"#fbbf24":"#d97706"};case"settled":return{borderColor:n?"#34d399":"#0d9488",borderSize:.15,dotColor:n?"#34d399":"#0d9488"};default:return{borderColor:n?"#333845":"#d6dbe5",borderSize:.11,dotColor:n?"#6b7280":"#8b92a1"}}}const dg=re.forwardRef(function({data:n,dark:t,domainFilter:e,edgeKindFilter:a="all",egoDepth:i=1,timelapseVisibleIds:s=null,timelapseHighlightId:o=null,query:l,selectedId:u,pathNodeIds:d,pathEdgeIds:c,insightTierById:h,onSelect:f,onCommunitiesChange:v,onConceptCommunityMapChange:_,onFallbackList:b},g){const x=re.useRef(null),m=re.useRef(null),p=re.useRef(null),y=re.useRef(null),[T,E]=re.useState(null),[A,D]=re.useState(null),R=re.useRef(f);R.current=f;const G=re.useRef(s);G.current=s;const k=t?vo:po,S=t?"#15171c":"#f5f4f0",N=t?"#1b1d23":"#ffffff",z=t?"#f2f0ea":"#17181c",I=re.useRef(t);I.current=t;const w=re.useRef(z);w.current=z;const P=re.useMemo(()=>{const U=new Map;for(const Q of n.concepts)U.set(Q.id,Q);return U},[n.concepts]),{graph:L,rawCommunities:M,minScore:H,maxScore:j,initialSpan:O,layoutGroups:V}=re.useMemo(()=>{const U=new Re({type:"directed",multi:!1}),Q=n.concepts,ae=n.links,q=n.domains,X=new Map;q.forEach(Y=>{X.set(Y.id,Y.name)});const B=I.current,xe=B?vo:po,Ne=B?"#1b1d23":"#ffffff";Q.forEach((Y,se)=>{const ie=Y.mention_count??1,ne=Y.source_graph_title||(Y.domain_id?X.get(Y.domain_id):void 0)||"",ge=Hr(ie,0),Le=Vr(ge,B);U.addNode(Y.id,{x:0,y:0,score:1,rank:se,label:lg(Y.canonical_label,18),fullLabel:Y.canonical_label,sourceTag:ne,metaText:$r(ne,ge,ie,0),modularityClass:0,communityId:Y.domain_id||"unassigned",domainId:Y.domain_id||"unassigned",degree:0,mentions:ie,insightTier:ge,color:xe[0],surfaceColor:Ne,statusDotColor:Le.dotColor,borderColor:Le.borderColor,borderSize:Le.borderSize})});const Ee=new Map;for(const Y of ae){if(!U.hasNode(Y.from_concept)||!U.hasNode(Y.to_concept)||Y.from_concept===Y.to_concept)continue;const se=JSON.stringify([Y.from_concept,Y.to_concept]),ie=Ee.get(se);ie?ie.push(Y):Ee.set(se,[Y])}for(const Y of Ee.values()){const se=Y[0],ie=Y.some(ge=>sg(ge.relation_type,ge.directed==null?void 0:!!ge.directed)),ne=new Set(Y.map(ge=>{const Le=bo(ge.relation_type||"related");return ge.status==="confirmed"?Le:Le+"（待确认）"}));U.addEdgeWithKey(se.id,se.from_concept,se.to_concept,{edgeKind:ie?"directed":"undirected",relationType:se.relation_type||"related",label:[...ne].join(" / "),linkIds:Y.map(ge=>ge.id)})}const we=Cf(U,Q.map(Y=>({id:Y.id,label:Y.canonical_label,domainId:Y.domain_id??null,sourceGraphId:Y.source_graph_id??null,sourceGraphTitle:Y.source_graph_title??null,mentions:Y.mention_count??1})),q);U.forEachNode(Y=>{const se=we.nodeCommunityId[Y]??"unassigned",ie=we.nodePaletteIdx[Y]??0;U.setNodeAttribute(Y,"communityId",se),U.setNodeAttribute(Y,"modularityClass",ie),U.setNodeAttribute(Y,"color",xe[ie%6])});let de=1/0,_e=-1/0;U.forEachNode((Y,se)=>{const ie=U.degree(Y),ne=(ie>0?3.5:0)+ie*1.65+Math.log1p(Math.max(0,se.mentions))*1.4,ge=Hr(se.mentions,ie),Le=Vr(ge,B);U.setNodeAttribute(Y,"degree",ie),U.setNodeAttribute(Y,"score",ne),U.setNodeAttribute(Y,"insightTier",ge),U.setNodeAttribute(Y,"statusDotColor",Le.dotColor),U.setNodeAttribute(Y,"borderColor",Le.borderColor),U.setNodeAttribute(Y,"borderSize",Le.borderSize),U.setNodeAttribute(Y,"metaText",$r(se.sourceTag,ge,se.mentions,ie)),ne<de&&(de=ne),ne>_e&&(_e=ne)}),Number.isFinite(de)||(de=0),(!Number.isFinite(_e)||_e<=de)&&(_e=de+1),U.nodes().sort((Y,se)=>{const ie=U.getNodeAttributes(Y),ne=U.getNodeAttributes(se);return(ne.degree>0?1:0)!=(ie.degree>0?1:0)?ne.degree>0?1:-1:ne.score!==ie.score?ne.score-ie.score:ne.degree!==ie.degree?ne.degree-ie.degree:ne.mentions!==ie.mentions?ne.mentions-ie.mentions:Y.localeCompare(se)}).forEach((Y,se)=>{U.setNodeAttribute(Y,"rank",se)});const Te=U.order<400?so(U,we.nodeCommunityId):0;return{graph:U,rawCommunities:we.communities,minScore:de,maxScore:_e,initialSpan:Te,layoutGroups:we.nodeCommunityId}},[n]),ee=re.useRef(null),[ce,fe]=re.useState(null),pe=O||(ce?.graph===L?ce.span:0);re.useEffect(()=>{if(O)return;const U=Lf(L,V),Q=JSON.stringify(U),ae=ee.current;if(ae?.key===Q&&lo(L,U.ids,ae.result)){fe({graph:L,span:ae.result.span});return}let q=!0,X;const B=()=>{q=!1,X?.terminate()},xe=()=>{q&&(B(),fe({graph:L,span:so(L,V)}))};try{X=new Worker(new URL("/static/app/assets/galaxyLayout.worker-DyR1IWYx.js",import.meta.url),{type:"module"}),X.onerror=xe,X.onmessageerror=xe,X.onmessage=({data:Ne})=>{if(q){if(!lo(L,U.ids,Ne)){xe();return}B(),ee.current={key:Q,result:Ne},fe({graph:L,span:Ne.span})}},X.postMessage(U)}catch{xe()}return B},[L,O,V]);const{communities:De,conceptCommunityMap:ue}=re.useMemo(()=>{const U=M.map(q=>({id:q.id,label:q.label,color:k[q.paletteIdx%6],count:q.count,source:q.source,isIsolatedGroup:q.isIsolatedGroup})),Q=new Map;for(const q of U)Q.set(q.id,q);const ae={};return L.forEachNode((q,X)=>{const B=Q.get(X.communityId);B&&(ae[q]={id:B.id,label:B.label,color:B.color})}),{communities:U,conceptCommunityMap:ae}},[M,L,k]);return re.useEffect(()=>{v?.(De)},[De,v]),re.useEffect(()=>{_?.(ue)},[ue,_]),re.useEffect(()=>{const U=x.current;if(!U||!pe)return;D(null);const ae=document.createElement("canvas").getContext("2d");function q({attributes:me}){const Ae=String(me.metaText||"").trim();if(!Ae)return null;const Ie=w.current,It=typeof me.statusDotColor=="string"&&me.statusDotColor?me.statusDotColor:Ie,Je=11;let et=Ae.length*10+22;return ae&&(ae.font=`${Je}px ${jr}`,et=Math.ceil(ae.measureText(Ae).width)+22),{type:"svg",svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${et}" height="19">
            <circle cx="6" cy="9.5" r="3" fill="${mo(It)}" />
            <text x="14" y="13" font-family='${jr}' font-size="${Je}" fill="${Ie}" opacity="0.82">${mo(Ae)}</text>
          </svg>`}}const X=L.order>80?.78:L.order>30?.94:1.15,B=pe*.0085*X,xe=pe*.025*X,Ne=pe*.0022*X,Ee=pe*.0046*X,we=()=>new ff(L,U,{customNodeState:{status:"normal"},customEdgeState:{status:"normal"},customGraphState:{hasActiveSubgraph:!1,isDark:I.current},primitives:{depthLayers:["edges","nodes","overlay","activeEdges","activeNodes","focusedNodes"],nodes:{shapes:[Pf()],variables:{borderColor:{type:"color",default:"#ffffff"},borderSize:{type:"number",default:.11},surfaceColor:{type:"color",default:"#ffffff"}},layers:[jo(),Bf({borders:[{size:{attribute:"borderSize",default:.11},color:{attribute:"borderColor",default:"#ffffff"},mode:"relative"},{size:.07,color:{attribute:"surfaceColor",default:"#ffffff"},mode:"relative"},{size:0,fill:!0,color:{attribute:"color"}}]})],labelAttachments:{conceptMeta:q}},edges:{paths:[Ho(),If(),$o()],extremities:[Ff({lengthRatio:6,widthRatio:4})],layers:[ln()]}},styles:{stage:{background:"transparent"},nodes:[ri.nodes,{color:{attribute:"color"},labelFont:jr,labelSize:12,labelColor:"#17181c",backdropColor:"#ffffff",backdropBorderColor:"#ded5c4",backdropBorderWidth:1,backdropCornerRadius:10,backdropShadowColor:"rgba(42, 32, 18, 0.12)",backdropLabelPadding:10,labelBackgroundColor:"#ffffffcc",labelBackgroundPadding:3,size:{attribute:"score",min:B,max:xe,minValue:H,maxValue:j}},{when:(me,Ae,{isDark:Ie})=>!!Ie,then:{labelColor:"#f2f0ea",backdropColor:"#1b1d23",backdropBorderColor:"#3b352c",backdropShadowColor:"rgba(0, 0, 0, 0.42)",labelBackgroundColor:"#1b1d23cc"}},{matchState:"status",cases:{normal:{depth:"nodes"},active:{depth:"activeNodes"}}},{when:(me,{status:Ae},{hasActiveSubgraph:Ie})=>!!Ie&&Ae==="active",then:{labelVisibility:"visible"}},{when:(me,{isHovered:Ae,isHighlighted:Ie})=>Ae||Ie,then:{depth:"focusedNodes",labelVisibility:"visible",labelAttachment:"conceptMeta",backdropVisibility:"visible"}},{when:(me,{status:Ae},{hasActiveSubgraph:Ie})=>Ie&&Ae==="normal",then:{labelVisibility:"hidden"}}],edges:[ri.edges,{depth:"edges",path:"straight",parallelPath:"curved",selfLoopPath:"loop",opacity:.3,size:Ne,color:{attribute:"edgeKind",dict:nr}},{when:(me,Ae,{isDark:Ie})=>!!Ie,then:{opacity:.36}},{matchData:"edgeKind",cases:{directed:{head:"arrow"}}},{matchState:"status",cases:{direct:{depth:"activeEdges",opacity:1,size:Ee},indirect:{depth:"activeEdges",opacity:.5,size:Ee*.85},path:{depth:"activeEdges",opacity:1,size:Ee*1.35,color:"#1d4ed8"}}},{when:(me,{status:Ae},{isDark:Ie})=>Ae==="path"&&!!Ie,then:{color:"#60a5fa"}}]},settings:{itemSizesReference:"positions",renderLabels:!0,renderEdgeLabels:L.size<=60,labelDensity:Xn(L.order,1).labelDensity,labelGridCellSize:112,labelRenderedSizeThreshold:Xn(L.order,1).labelRenderedSizeThreshold,stagePadding:68,minCameraRatio:.05,maxCameraRatio:4.5,allowInvalidContainer:!0}});let de;try{de=we()}catch(me){D(me instanceof Error?me.message:"WebGL 星图渲染初始化失败");return}const _e=I.current?"#15171c":"#f5f4f0",ve=ig({color:`${_e}00`});Qf("overlay",de,ve),p.current=de,y.current=ve;let Te=Xn(L.order,de.getCamera().getState().ratio).tier;const Y=()=>{const me=de.getCamera().getState().ratio,Ae=Xn(L.order,me);Ae.tier!==Te&&(Te=Ae.tier,de.setSettings({labelDensity:Ae.labelDensity,labelRenderedSizeThreshold:Ae.labelRenderedSizeThreshold}))},se=()=>{const me=m.current;if(!me)return;const Ae=de.getCamera().getState().ratio,Ie=G.current,It=new Map;L.forEachNode((ze,Et)=>{if(Ie&&!Ie.has(ze))return;const ct=de.getNodeDisplayData(ze);if(!ct)return;const wt=It.get(Et.communityId)??[];wt.push({x:ct.x,y:ct.y}),It.set(Et.communityId,wt)});const Je=me.querySelectorAll("[data-cluster-wm]"),et=[];Je.forEach(ze=>{const Et=ze.dataset.clusterWm||"",ct=It.get(Et);if(!ct||ct.length<4||Ae<.42){ze.style.opacity="0";return}const wt=ct.map(He=>He.x).sort((He,$t)=>He-$t),At=ct.map(He=>He.y).sort((He,$t)=>He-$t),Ve=wt[Math.floor(wt.length/2)],ht=At[Math.min(At.length-1,Math.floor(At.length*.88))],qe=de.graphToViewport({x:Ve,y:ht}),cn=Math.round(qe.x),Me=Math.round(qe.y-26),Ft=Math.max(48,Math.ceil((ze.offsetWidth||100)/2)+8),Ce=Math.max(24,(ze.offsetHeight||22)+8),bt={x1:cn-Ft,y1:Me-Ce,x2:cn+Ft,y2:Me};if(et.some(He=>!(bt.x2<He.x1||bt.x1>He.x2||bt.y2<He.y1||bt.y1>He.y2))){ze.style.opacity="0";return}et.push(bt),ze.style.transform=`translate3d(${cn}px, ${Me}px, 0) translate(-50%, -100%)`,ze.style.opacity=Ae<.6?"0.48":"0.84"})},ie=({node:me})=>{const Ae=P.get(me)??null;R.current(Ae)},ne=()=>{R.current(null)},ge=({node:me})=>{E(me),U.style.cursor="pointer"},Le=()=>{E(null),U.style.cursor="grab"},Ye=me=>{me.preventDefault(),D("浏览器 WebGL 上下文已暂停")};de.on("clickNode",ie),de.on("clickStage",ne),de.on("enterNode",ge),de.on("leaveNode",Le),de.on("afterRender",se),de.getCamera().on("updated",Y),Y(),se();const St=U.querySelectorAll("canvas");return St.forEach(me=>me.addEventListener("webglcontextlost",Ye)),()=>{St.forEach(me=>me.removeEventListener("webglcontextlost",Ye)),de.kill(),p.current=null,y.current=null}},[L,H,j,pe,P]),re.useEffect(()=>{L.forEachNode((Q,ae)=>{const q=h?.[Q]??Hr(ae.mentions,ae.degree),X=Vr(q,t),B=k[ae.modularityClass%6],xe=$r(ae.sourceTag,q,ae.mentions,ae.degree);ae.insightTier!==q&&L.setNodeAttribute(Q,"insightTier",q),ae.color!==B&&L.setNodeAttribute(Q,"color",B),ae.surfaceColor!==N&&L.setNodeAttribute(Q,"surfaceColor",N),ae.borderColor!==X.borderColor&&L.setNodeAttribute(Q,"borderColor",X.borderColor),ae.borderSize!==X.borderSize&&L.setNodeAttribute(Q,"borderSize",X.borderSize),ae.statusDotColor!==X.dotColor&&L.setNodeAttribute(Q,"statusDotColor",X.dotColor),ae.metaText!==xe&&L.setNodeAttribute(Q,"metaText",xe)});const U=p.current;U&&(U.setGraphState({isDark:t}),U.refresh({skipIndexation:!0}))},[L,t,k,N,h]),re.useEffect(()=>{const U=p.current,Q=y.current;if(!U||!Q)return;const ae=l.trim().toLowerCase(),q=d.length>0,X=new Set(d),B=new Set(c),xe=T||u,Ne=e!=="all",Ee=a!=="all",we=!!ae,de=s!==null,_e=!!(xe||q||Ne||Ee||we||de);if(de&&s)L.forEachNode(ve=>{const Te=s.has(ve);U.setNodeState(ve,{status:Te?"active":"normal",isHighlighted:!!(o&&ve===o&&Te)})}),L.forEachEdge((ve,Te,Y,se)=>{const ne=(!Ee||Te.edgeKind===a)&&s.has(Y)&&s.has(se);U.setEdgeState(ve,{status:ne?"direct":"normal"})});else if(q)L.forEachNode(ve=>{const Te=X.has(ve);U.setNodeState(ve,{status:Te?"active":"normal",isHighlighted:Te})}),L.forEachEdge((ve,Te,Y,se)=>{const ie=Te.linkIds.some(ne=>B.has(ne))||B.size===0&&X.has(Y)&&X.has(se);U.setEdgeState(ve,{status:ie?"path":"normal"})});else if(xe&&L.hasNode(xe)){const ve=new Set(L.neighbors(xe)),Te=new Set([xe,...ve]);if(i===2)for(const Y of ve)for(const se of L.neighbors(Y))Te.add(se);L.forEachNode(Y=>{const se=Te.has(Y);U.setNodeState(Y,{status:se?"active":"normal",isHighlighted:Y===u})}),L.forEachEdge((Y,se,ie,ne)=>{if(Ee&&se.edgeKind!==a){U.setEdgeState(Y,{status:"normal"});return}let ge="normal";ie===xe||ne===xe?ge="direct":Te.has(ie)&&Te.has(ne)&&(ge="indirect"),U.setEdgeState(Y,{status:ge})})}else if(Ne||we||Ee){const ve=new Set,Te=new Set;Ee&&L.forEachEdge((Y,se,ie,ne)=>{se.edgeKind===a&&(Te.add(ie),Te.add(ne))}),L.forEachNode((Y,se)=>{const ie=!Ne||se.communityId===e||se.domainId===e,ne=!we||(se.fullLabel||se.label).toLowerCase().includes(ae),ge=!Ee||Te.has(Y),Le=ie&&ne&&ge;Le&&ve.add(Y),U.setNodeState(Y,{status:Le?"active":"normal",isHighlighted:we&&Le})}),L.forEachEdge((Y,se,ie,ne)=>{const Le=(!Ee||se.edgeKind===a)&&ve.has(ie)&&ve.has(ne);U.setEdgeState(Y,{status:Le?Ee?"direct":"indirect":"normal"})})}else L.forEachNode(ve=>{U.setNodeState(ve,{status:"normal",isHighlighted:!1})}),L.forEachEdge(ve=>{U.setEdgeState(ve,{status:"normal"})});Q.setColor(_e?`${S}cc`:`${S}00`),U.setGraphState({hasActiveSubgraph:_e})},[L,pe,T,u,e,a,i,s,o,l,d,c,S]),re.useImperativeHandle(g,()=>({zoomIn:()=>{p.current?.getCamera().zoomIn({duration:Fn(240),factor:1.5})},zoomOut:()=>{p.current?.getCamera().zoomOut({duration:Fn(240),factor:1.5})},fit:()=>{p.current?.getCamera().reset({duration:Fn(320)})},focus:U=>{const Q=p.current;if(!Q)return;const ae=Q.getNodeDisplayData(U);ae&&Q.getCamera().animate({x:ae.x,y:ae.y,ratio:.36},{duration:Fn(420)})}}),[]),A?C.jsxs("div",{className:"h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-[var(--bg-app)]",children:[C.jsx("p",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"当前环境暂不支持 WebGL 星图渲染"}),C.jsx("p",{className:"text-xs text-[var(--ink-muted)] max-w-sm",children:A}),b?C.jsx("button",{type:"button",onClick:b,className:"px-4 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:"切换至列表视图"}):null]}):C.jsxs("div",{className:"w-full h-full relative overflow-hidden",children:[C.jsx("div",{ref:x,"aria-label":"概念星图 WebGL 画布","data-sigma-canvas":"true",className:"w-full h-full relative select-none cursor-grab active:cursor-grabbing",style:{backgroundColor:S}}),C.jsxs("div",{hidden:!!pe,role:"status",className:"absolute inset-0 place-content-center text-center text-xs text-[var(--ink-muted)]",children:["正在排列 ",L.order.toLocaleString()," 个概念…"]}),C.jsx("div",{ref:m,"aria-hidden":"true",className:"pointer-events-none absolute inset-0 overflow-hidden",children:De.filter(U=>!U.isIsolatedGroup&&!U.id.startsWith("louvain-micro-")&&U.count>=4).slice(0,7).map(U=>C.jsxs("span",{"data-cluster-wm":U.id,className:"reader-serif pointer-events-none select-none absolute left-0 top-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs tracking-widest whitespace-nowrap transition-opacity duration-200",style:{opacity:0,backgroundColor:t?"rgba(27, 29, 35, 0.72)":"rgba(245, 244, 240, 0.78)",color:t?"#d8cfc0":"#564c40",border:`1px solid ${U.color}38`},children:[C.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:U.color}}),C.jsx("span",{children:U.label})]},U.id))})]})});function qr(r){const{mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i}=r,s=a>0||i,o=(t??n)>=2||e>=3;if(s){const l=a>0&&i?`已被 ${a} 条随记双链引用，并纳入线索白板沉淀。`:a>0?`已被 ${a} 条随记通过 [[双链]] 引用沉淀。`:"已纳入线索白板并形成整理结构，可结合原文继续深挖。";return{tier:"settled",badgeLabel:"已沉淀",shortLabel:"已沉淀",badgeVariant:"success",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:l}}return o?{tier:"hub",badgeLabel:"跨资料枢纽·待整理",shortLabel:"待整理",badgeVariant:"warning",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:"跨多处脉络高频出现，建议通过随记双链或线索白板系统沉淀。"}:{tier:"collected",badgeLabel:"已收录",shortLabel:"已收录",badgeVariant:"neutral",mentionCount:n,sourceCount:t,degree:e,noteCiteCount:a,inCuratedBoard:i,hintText:"已收录入概念星图，可结合伴读追问来龙去脉或核对来源白板。"}}function kg(){const[r,n]=Us(),{data:t,isLoading:e,isError:a,error:i,refetch:s,isFetching:o}=js(),{data:l=[]}=Hs(!1),u=vr(W=>W.resolvedTheme),d=vr(W=>W.setImportOpen),c=vr(W=>W.pushToast),h=$s(W=>W.standaloneNotes),f=ll(W=>W.byGraph),v=r.get("concept"),{data:_,isLoading:b}=Vs(v),g=re.useRef(null),[x,m]=re.useState("all"),[p,y]=re.useState(!1),[T,E]=re.useState("all"),[A,D]=re.useState(1),[R,G]=re.useState(!1),[k,S]=re.useState(!1),[N,z]=re.useState(0),[I,w]=re.useState(1),[P,L]=re.useState(!0),[M,H]=re.useState(!1),[j,O]=re.useState(""),[V,ee]=re.useState("canvas"),[ce,fe]=re.useState(!0),[pe,De]=re.useState([]),[ue,U]=re.useState({}),[Q,ae]=re.useState(!1),[q,X]=re.useState(""),[B,xe]=re.useState(""),[Ne,Ee]=re.useState(!1),[we,de]=re.useState(""),[_e,ve]=re.useState(null),[Te,Y]=re.useState(!1),se=t?.snapshot?.data_revision,ie=re.useRef(0);re.useEffect(()=>{ie.current+=1,ve(null),de(""),Ee(!1)},[se]);const ne=t?.concepts??[],ge=t?.links??[],Le=t?.domains??[],{connectedConceptIds:Ye,degreeByConceptId:St}=re.useMemo(()=>{const W=new Set(ne.map(Pe=>Pe.id)),J=new Set,he=new Map,Fe=new Set;for(const Pe of ge)if(Pe.from_concept!==Pe.to_concept&&W.has(Pe.from_concept)&&W.has(Pe.to_concept)){const ot=`${Pe.from_concept}__${Pe.to_concept}`;if(Fe.has(ot))continue;Fe.add(ot),J.add(Pe.from_concept),J.add(Pe.to_concept),he.set(Pe.from_concept,(he.get(Pe.from_concept)??0)+1),he.set(Pe.to_concept,(he.get(Pe.to_concept)??0)+1)}return{connectedConceptIds:J,degreeByConceptId:he}},[ne,ge]),{noteCiteCountByConceptId:me,boardCitedConceptIds:Ae,curatedGraphIds:Ie}=re.useMemo(()=>{const W=new Map;for(const Fe of h){const Pe=new Set;for(const ot of za(Fe.body))ot.kind==="concept"&&Pe.add(ot.id);for(const ot of Pe)W.set(ot,(W.get(ot)??0)+1)}const J=new Set,he=new Set;for(const[Fe,Pe]of Object.entries(f)){(Pe.groups.length>0||Pe.pinnedNotes.length>0||Pe.customEdges.length>0||Pe.stages.length>0||Object.keys(Pe.positions).length>0)&&he.add(Fe);for(const Os of Pe.pinnedNotes)for(const Ga of za(Os.body))Ga.kind==="concept"&&J.add(Ga.id)}return{noteCiteCountByConceptId:W,boardCitedConceptIds:J,curatedGraphIds:he}},[h,f]),It=re.useMemo(()=>{const W={};for(const J of ne){const he=qr({mentionCount:J.mention_count??1,sourceCount:null,degree:St.get(J.id)??0,noteCiteCount:me.get(J.id)??0,inCuratedBoard:Ae.has(J.id)||!!(J.source_graph_id&&Ie.has(J.source_graph_id))});W[J.id]=he.tier}return W},[ne,St,me,Ae,Ie]),Je=Ye.size,et=Math.max(0,ne.length-Je),ze=p&&Je>0&&et>0,Et=ze?Je:ne.length,ct=re.useMemo(()=>t?ze?{...t,concepts:t.concepts.filter(W=>Ye.has(W.id))}:t:null,[t,ze,Ye]),wt=re.useMemo(()=>ne.map(W=>({value:W.id,label:W.canonical_label})),[ne]),At=re.useMemo(()=>{const W=new Map;for(const J of Le)W.set(J.id,J.name);return W},[Le]),Ve=re.useMemo(()=>[...ne].sort((W,J)=>{const he=W.created_at||"",Fe=J.created_at||"";return he&&Fe&&he!==Fe?he.localeCompare(Fe):(J.mention_count??0)-(W.mention_count??0)}),[ne]),ht=re.useMemo(()=>Ve.map(W=>W.id),[Ve]);re.useEffect(()=>{if(!k||!R||ht.length===0)return;const W=Math.max(1,Math.ceil(ht.length/40)),J=Math.round(190/I),he=window.setInterval(()=>{z(Fe=>Fe>=ht.length?(S(!1),ht.length):Math.min(ht.length,Fe+W))},J);return()=>window.clearInterval(he)},[k,R,ht.length,I]);const qe=Ve.length>0?Math.min(Ve.length,Math.max(1,N)):0,cn=re.useMemo(()=>!R||qe===0?null:new Set(ht.slice(0,qe)),[R,ht,qe]),Me=re.useMemo(()=>!R||qe===0?null:Ve[qe-1]??null,[R,Ve,qe]);re.useEffect(()=>{!R||!P||M||!Me||g.current?.focus(Me.id)},[R,P,M,Me]);const Ft=re.useMemo(()=>{if(!Me)return null;const W=ue[Me.id];if(W)return W;if(Me.domain_id){const J=At.get(Me.domain_id);if(J)return{label:J,color:"var(--accent)"}}return null},[Me,ue,At]),Ce=re.useMemo(()=>ne.find(W=>W.id===v)??null,[ne,v]),bt=re.useMemo(()=>{if(!Ce)return null;const W=ue[Ce.id];if(W)return W;if(Ce.domain_id){const J=At.get(Ce.domain_id);if(J)return{label:J,color:"var(--accent)"}}return null},[Ce,ue,At]),it=re.useMemo(()=>{if(!Ce)return null;const W=_?.mentions??[],J=W.length>0?new Set(W.map(Fe=>Fe.source_id||Fe.graph_id)).size:null,he=Ae.has(Ce.id)||!!(Ce.source_graph_id&&Ie.has(Ce.source_graph_id))||W.some(Fe=>Ie.has(Fe.graph_id));return qr({mentionCount:_?.concept?.mention_count??Ce.mention_count??W.length,sourceCount:J,degree:St.get(Ce.id)??_?.links.length??0,noteCiteCount:me.get(Ce.id)??0,inCuratedBoard:he})},[Ce,_,St,me,Ae,Ie]),He=re.useMemo(()=>{const W=j.trim().toLowerCase();return ne.filter(J=>{if(ze&&!Ye.has(J.id))return!1;if(x!=="all"){if(x.startsWith("louvain-")||x.startsWith("isolated-")){const he=ue[J.id];if(!he||he.id!==x)return!1}else if((J.domain_id||"unassigned")!==x)return!1}return W?J.canonical_label.toLowerCase().includes(W)||(J.summary||J.description||"").toLowerCase().includes(W):!0})},[ne,ue,Ye,x,ze,j]),$t=re.useMemo(()=>{const W=j.trim().toLowerCase();return W?ne.filter(J=>J.canonical_label.toLowerCase().includes(W)).slice(0,6):[]},[ne,j]),ft=re.useCallback(W=>{const J=new URLSearchParams(r);W?J.set("concept",W.id):J.delete("concept"),n(J,{replace:!0}),W&&g.current?.focus(W.id)},[r,n]);re.useEffect(()=>{if(!Ce||Q)return;const W=J=>{if(J.key!=="Escape"||J.defaultPrevented)return;const he=J.target;he&&(he.tagName==="INPUT"||he.tagName==="TEXTAREA"||he.isContentEditable)||ft(null)};return window.addEventListener("keydown",W),()=>window.removeEventListener("keydown",W)},[Ce,Q,ft]);const Ws=async()=>{if(!q||!B||q===B){de("请选择两个不同的起点和终点概念。");return}const W=++ie.current;Ee(!0),de("");try{const J=await Ua.conceptPath(q,B);if(W!==ie.current)return;ve({labels:J.path.map(he=>he.canonical_label),nodeIds:J.path.map(he=>he.id),edgeIds:J.relations.map(he=>he.id),explanation:J.explanation||""})}catch(J){if(W!==ie.current)return;ve(null),de(yr(J,"这两个概念之间暂未找到连通路径。"))}finally{W===ie.current&&Ee(!1)}},Bs=async()=>{Y(!0);try{await Ua.galaxyDomainRefresh(),await s(),c({kind:"success",title:"已提交领域聚类刷新"})}catch(W){c({kind:"error",title:"领域刷新失败",description:yr(W)})}finally{Y(!1)}};return C.jsx(sl,{children:C.jsxs("div",{className:"flex flex-col h-full min-h-0 overflow-hidden bg-[var(--bg-app)]",children:[C.jsx(qs,{title:"概念星图",subtitle:ne.length>0?ze?`已聚焦 ${Je} 关联概念 · ${ge.length} 连线（已折叠 ${et} 待连线）`:`${ne.length} 概念 · ${ge.length} 连线`:void 0,center:ne.length>0?C.jsx(Ha,{value:V,onValueChange:ee,ariaLabel:"切换星图画布或列表视图",items:[{value:"canvas",label:"星图",icon:C.jsx(mr,{className:"h-3.5 w-3.5"})},{value:"list",label:"列表",icon:C.jsx(ul,{className:"h-3.5 w-3.5"})}]}):void 0,actions:ne.length>0?C.jsxs(C.Fragment,{children:[Je>0&&et>0?C.jsxs(gt,{size:"sm",variant:ze?"secondary":"ghost",onClick:()=>{y(W=>{const J=!W;return J&&x.startsWith("isolated-")&&m("all"),J})},children:[C.jsx(mr,{className:"h-3.5 w-3.5"}),ze?`显示待连线 (+${et})`:"仅看关联网络"]}):null,C.jsxs(al,{open:Q,onOpenChange:ae,children:[C.jsx(il,{asChild:!0,children:C.jsxs(gt,{size:"sm",variant:Q||_e?"secondary":"ghost",disabled:ne.length<2,children:[C.jsx(fl,{className:"h-3.5 w-3.5"}),"路径探索"]})}),C.jsxs(ol,{align:"end",side:"bottom",sideOffset:8,className:"w-80 space-y-2.5",style:{maxWidth:"calc(100vw - 2rem)"},children:[C.jsxs("div",{className:"flex items-center justify-between",children:[C.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念最短路径探索"}),C.jsx("button",{type:"button","aria-label":"关闭路径探索",onClick:()=>ae(!1),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(hn,{className:"h-3.5 w-3.5"})})]}),C.jsxs("div",{className:"grid grid-cols-1 gap-2",children:[C.jsx(ja,{ariaLabel:"起点概念",value:ne.some(W=>W.id===q)?q:"",onValueChange:X,options:wt,placeholder:"选择起点概念…"}),C.jsx(ja,{ariaLabel:"终点概念",value:ne.some(W=>W.id===B)?B:"",onValueChange:xe,options:wt,placeholder:"选择终点概念…"})]}),C.jsxs("div",{className:"flex items-center gap-2",children:[C.jsxs(gt,{size:"sm",variant:"primary",disabled:Ne,onClick:()=>{Ws()},children:[Ne?C.jsx(br,{className:"h-3 w-3 animate-spin"}):null,"查找路径"]}),_e?C.jsx(gt,{size:"sm",variant:"ghost",onClick:()=>{ve(null),de("")},children:"清除高亮"}):null]}),we?C.jsx("p",{className:"text-xs text-[var(--danger)]",children:we}):null,_e?C.jsxs("div",{className:"rounded-xl bg-[var(--accent-soft)] p-2.5 text-xs text-[var(--ink-secondary)]",children:[C.jsx("p",{className:"font-medium text-[var(--accent)]",children:_e.labels.join(" → ")}),_e.explanation?C.jsx("p",{className:"mt-1 text-xs leading-relaxed",children:_e.explanation}):null]}):null]})]}),V==="canvas"?C.jsxs(gt,{size:"sm",variant:R?"secondary":"ghost",disabled:ne.length<2,onClick:()=>{R?(G(!1),S(!1)):(ft(null),ve(null),z(1),G(!0),S(!0))},children:[k?C.jsx($a,{className:"h-3.5 w-3.5"}):C.jsx(Va,{className:"h-3.5 w-3.5"}),"生长回放"]}):null]}):void 0}),t?.totals?.outdated_graph_count?C.jsxs("p",{role:"status",className:"px-4 py-1 text-xs text-[var(--ink-secondary)] bg-[var(--bg-subtle)]",children:["已隐藏 ",t.totals.outdated_graph_count," 张旧版脉络。可在知识脉络查看历史，或从最新版资料重新提取。"]}):null,C.jsxs("div",{className:"flex-1 min-h-0 flex overflow-hidden",children:[C.jsxs("div",{className:"flex-1 min-w-0 h-full relative overflow-hidden",children:[e?C.jsxs("div",{className:"h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]",children:[C.jsx(br,{className:"h-4 w-4 animate-spin"}),"正在构建 WebGL 概念星图…"]}):a?C.jsx(Ma,{icon:C.jsx(Xs,{className:"h-5 w-5 text-[var(--danger)]"}),title:"星图读取失败",description:yr(i),action:C.jsx(gt,{size:"sm",onClick:()=>{s()},children:"重试"})}):ne.length===0?C.jsx("div",{className:"h-full flex items-center justify-center p-6",children:C.jsx(Ma,{illustration:C.jsx(rl,{}),title:l.length>0?"概念星图尚未点亮":"还没有全局概念",description:l.length>0?`资料库已有 ${l.length} 份资料，尚未提取跨资料概念脉络。打开任意资料并点击顶栏「提取线索」，即可将核心概念与跨资料关联汇聚到星图中。`:"导入资料并生成知识脉络后，跨资料的概念网络会自动在这里汇聚成概念星图。",action:C.jsxs("div",{className:"flex flex-col items-center gap-3.5 max-w-xl",children:[l.length>0?C.jsx("div",{className:"flex flex-wrap items-center justify-center gap-1.5",children:l.slice(0,5).map(W=>{const J=Ys(W);return C.jsxs(Nt,{to:`/sources/${encodeURIComponent(W.id)}`,className:"inline-flex items-center gap-1.5 max-w-48 h-7 px-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors",children:[C.jsx(fn,{className:"h-3 w-3 text-[var(--accent)] shrink-0"}),C.jsx("span",{className:"truncate",children:J.displayTitle})]},W.id)})}):null,C.jsxs("div",{className:"flex flex-wrap items-center justify-center gap-2",children:[l.length>0?C.jsxs(Nt,{to:`/sources/${encodeURIComponent(l[0].id)}`,className:"inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:[C.jsx(fn,{className:"h-3.5 w-3.5"}),"打开资料并提取线索"]}):C.jsxs(gt,{variant:"primary",size:"sm",onClick:()=>d(!0),children:[C.jsx(Wa,{className:"h-3.5 w-3.5"}),"导入资料"]}),C.jsxs(Nt,{to:"/sources",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:["前往资料库",l.length>0?` (${l.length})`:""]}),C.jsx(Nt,{to:"/knowledge",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:"前往线索白板"})]})]})})}):V==="list"?C.jsxs("div",{className:"h-full overflow-y-auto py-6 px-4 sm:px-8 max-w-4xl mx-auto space-y-3",children:[C.jsxs("div",{className:"v2-paper-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5",children:[C.jsxs("label",{className:"relative flex-1 min-w-44",children:[C.jsx(Ba,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),C.jsx("input",{value:j,onChange:W=>O(W.target.value),placeholder:"筛选列表中的概念或摘要…","aria-label":"筛选星图概念列表",className:"w-full h-8 pl-8 pr-7 rounded-full bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),j?C.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>O(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:C.jsx(hn,{className:"h-3 w-3"})}):null]}),C.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[pe.length>0?C.jsxs(C.Fragment,{children:[C.jsxs("button",{type:"button",onClick:()=>m("all"),className:Xe("px-2.5 py-1 rounded-full text-xs border transition-colors",x==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",ne.length]}),pe.slice(0,6).map(W=>{const J=x===W.id;return C.jsxs("button",{type:"button",onClick:()=>m(J?"all":W.id),className:Xe("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs border transition-colors max-w-36",J?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[C.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:W.color}}),C.jsx("span",{className:"truncate",children:W.label})]},W.id)})]}):null,C.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums pl-1",children:["共 ",He.length," 项"]})]})]}),C.jsx("div",{className:"v2-paper-card rounded-2xl divide-y divide-[var(--border-default)] overflow-hidden",children:He.length===0?C.jsx("div",{className:"px-5 py-10 text-center text-xs text-[var(--ink-muted)]",children:"没有匹配当前筛选条件的概念，可清空搜索或切回「全部」。"}):He.map(W=>{const J=W.id===v,he=qr({mentionCount:W.mention_count??1,sourceCount:null,degree:St.get(W.id)??0,noteCiteCount:me.get(W.id)??0,inCuratedBoard:Ae.has(W.id)||!!(W.source_graph_id&&Ie.has(W.source_graph_id))});return C.jsxs("button",{type:"button",onClick:()=>ft(W),className:Xe("w-full text-left px-5 py-3 flex items-center justify-between gap-3 transition-colors",J?"bg-[var(--accent-soft)]":"hover:bg-[var(--bg-subtle)]"),children:[C.jsxs("div",{className:"min-w-0",children:[C.jsx("p",{className:"text-sm font-medium text-[var(--ink-primary)] truncate",children:W.canonical_label}),W.summary||W.description?C.jsx("p",{className:"mt-0.5 text-xs text-[var(--ink-secondary)] line-clamp-1",children:W.summary||W.description}):null]}),C.jsxs("div",{className:"flex items-center gap-2 shrink-0",children:[C.jsx(gn,{variant:he.badgeVariant,children:he.badgeLabel}),C.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:[he.degree," 连线 · ",he.mentionCount," 次出现"]})]})]},W.id)})})]}):C.jsx(dg,{ref:g,data:ct,dark:u==="dark",domainFilter:x,edgeKindFilter:T,egoDepth:A,timelapseVisibleIds:cn,timelapseHighlightId:R?Me?.id??null:null,query:j,selectedId:v,pathNodeIds:_e?.nodeIds??[],pathEdgeIds:_e?.edgeIds??[],insightTierById:It,onSelect:ft,onCommunitiesChange:De,onConceptCommunityMapChange:U,onFallbackList:()=>ee("list")}),ne.length>0&&V==="canvas"?C.jsxs("aside",{"aria-label":"星图图例与搜索",className:"absolute top-3 right-3 z-10 w-64 sm:w-72 v2-glass-bar rounded-2xl text-[var(--ink-primary)] overflow-hidden",style:{maxWidth:"calc(100vw - 1.75rem)"},children:[C.jsxs("div",{className:"px-3.5 py-2.5 flex items-center justify-between border-b border-[var(--border-default)]",children:[C.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"星图概览"}),C.jsxs("div",{className:"flex items-center gap-0.5",children:[C.jsx(st,{label:"刷新领域聚类",side:"bottom",children:C.jsx("button",{type:"button","aria-label":"刷新领域聚类",disabled:Te,onClick:()=>{Bs()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(fn,{className:Xe("h-3.5 w-3.5",Te&&"animate-spin")})})}),C.jsx(st,{label:"重新加载",side:"bottom",children:C.jsx("button",{type:"button","aria-label":"重新加载星图",disabled:o,onClick:()=>{s()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(Ks,{className:Xe("h-3.5 w-3.5",o&&"animate-spin")})})}),C.jsx(st,{label:ce?"折叠图例":"展开图例",side:"bottom",children:C.jsx("button",{type:"button","aria-label":ce?"折叠图例":"展开图例",onClick:()=>fe(W=>!W),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:ce?C.jsx(Zs,{className:"h-3.5 w-3.5"}):C.jsx(Qs,{className:"h-3.5 w-3.5"})})})]})]}),ce?C.jsxs("div",{className:"p-3.5 space-y-3 text-xs",children:[C.jsxs("div",{className:"space-y-1",children:[C.jsxs("p",{className:"text-xs leading-relaxed text-[var(--ink-secondary)] tabular-nums",children:["共 ",C.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:Et})," 颗概念星辰、"," ",C.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:ge.length})," 条脉络连线与"," ",C.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:pe.length})," 片星域。"]}),et>0&&Je>0?C.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)] tabular-nums",children:[C.jsxs("span",{children:["关联网络 ",Je," · 待连线 ",et]}),C.jsx("button",{type:"button",onClick:()=>{y(W=>{const J=!W;return J&&x.startsWith("isolated-")&&m("all"),J})},className:"text-[var(--accent)] hover:underline shrink-0",children:ze?"展开全部":"仅看关联"})]}):null]}),C.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-2",children:[C.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"星域与状态图例"}),C.jsxs("div",{className:"flex items-start gap-2",children:[C.jsx("span",{"aria-hidden":"true",className:"mt-1 inline-block h-3 w-3 rotate-45 border-2 border-[var(--ink-primary)] bg-transparent shrink-0"}),C.jsxs("div",{className:"leading-snug space-y-1",children:[C.jsx("p",{className:"font-medium text-[var(--ink-primary)]",children:"概念"}),C.jsx("p",{className:"text-xs text-[var(--ink-muted)]",children:"矿石色：领域 · 大小：连接度与出现频次"}),C.jsxs("div",{className:"flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[var(--ink-secondary)]",children:[C.jsxs("span",{className:"inline-flex items-center gap-1",children:[C.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--warn)] inline-block"}),"跨资料枢纽"]}),C.jsxs("span",{className:"inline-flex items-center gap-1",children:[C.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--ok)] inline-block"}),"已沉淀"]}),C.jsxs("span",{className:"inline-flex items-center gap-1",children:[C.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border border-[var(--border-strong)] inline-block"}),"已收录"]})]})]})]}),pe.length>0?C.jsxs("div",{className:"flex flex-wrap gap-1 pt-0.5 max-h-24 overflow-y-auto",children:[C.jsxs("button",{type:"button",onClick:()=>m("all"),className:Xe("px-2 py-0.5 rounded-full text-xs border transition-colors",x==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",Et]}),pe.slice(0,10).map(W=>{const J=x===W.id;return C.jsxs("button",{type:"button",onClick:()=>m(J?"all":W.id),className:Xe("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors max-w-36",J?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[C.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:W.color}}),C.jsx("span",{className:"truncate",children:W.label}),C.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:W.count})]},W.id)})]}):null]}),C.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-1.5",children:[C.jsxs("div",{className:"flex items-center justify-between",children:[C.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"关系边筛选"}),T!=="all"?C.jsx("button",{type:"button",onClick:()=>E("all"),className:"text-xs text-[var(--accent)] hover:underline",children:"显示全部"}):null]}),C.jsxs("button",{type:"button","aria-pressed":T==="directed",onClick:()=>E(W=>W==="directed"?"all":"directed"),className:Xe("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",T==="directed"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[C.jsxs("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:[C.jsx("line",{x1:"1",y1:"5",x2:"19",y2:"5",stroke:nr.directed,strokeWidth:"1.8"}),C.jsx("polygon",{points:"18,2 25,5 18,8",fill:nr.directed})]}),C.jsx("span",{children:"A 指向 B（前置 / 因果 / 支撑）"})]}),C.jsxs("button",{type:"button","aria-pressed":T==="undirected",onClick:()=>E(W=>W==="undirected"?"all":"undirected"),className:Xe("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",T==="undirected"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[C.jsx("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:C.jsx("line",{x1:"1",y1:"5",x2:"24",y2:"5",stroke:nr.undirected,strokeWidth:"1.8"})}),C.jsx("span",{children:"A 与 B 关联 / 跨篇共现"})]})]}),C.jsxs("div",{className:"pt-2 border-t border-[var(--border-default)] space-y-1.5",children:[C.jsxs("label",{className:"relative block",children:[C.jsx(Ba,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),C.jsx("input",{value:j,onChange:W=>O(W.target.value),placeholder:"搜索概念…","aria-label":"搜索星图概念",className:"w-full h-8 pl-8 pr-7 rounded-lg bg-[var(--bg-app)] border border-[var(--border-strong)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),j?C.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>O(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:C.jsx(hn,{className:"h-3 w-3"})}):null]}),$t.length>0?C.jsx("ul",{className:"rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] divide-y divide-[var(--border-default)] max-h-40 overflow-y-auto",children:$t.map(W=>C.jsx("li",{children:C.jsxs("button",{type:"button",onClick:()=>{ft(W),O("")},className:"w-full text-left px-2.5 py-1.5 text-xs text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2",children:[C.jsx("span",{className:"truncate",children:W.canonical_label}),C.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums shrink-0",children:W.mention_count??0})]})},W.id))}):null]})]}):null]}):null,ne.length>0&&V==="canvas"?C.jsx("div",{className:"pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-10 hidden sm:flex justify-center px-3",children:(()=>{const W=x!=="all"?pe.find(ot=>ot.id===x):null,J=!!(_e&&_e.nodeIds.length>0),he=!!(Ce&&!R&&!J),Fe=!!(R||J||he||W),Pe=R?`生长回放 · ${qe}/${Ve.length}`:J&&_e?`路径视图 · ${_e.nodeIds.length} 个概念`:he&&Ce?`局部邻域 · 「${Ce.canonical_label}」(${A}跳)`:W?`领域视图 · ${W.label}`:`全库星图 · ${Et} 概念`;return C.jsxs("div",{"aria-label":"星图当前视角",className:Xe("pointer-events-auto v2-glass-bar inline-flex items-center gap-2 h-8 px-3 rounded-full text-xs shadow-xs",Fe?"text-[var(--ink-primary)]":"text-[var(--ink-secondary)]"),children:[C.jsx("span",{"aria-hidden":"true",className:Xe("h-2 w-2 rounded-full shrink-0",R?"bg-[var(--warm)]":Fe?"bg-[var(--accent)]":"bg-[var(--ok)]")}),C.jsx("span",{className:"max-w-64 truncate font-medium tabular-nums",children:Pe}),Fe?C.jsx("button",{type:"button",onClick:()=>{G(!1),S(!1),H(!1),ve(null),ft(null),m("all"),g.current?.fit()},className:"pl-1.5 border-l border-[var(--border-default)] text-[11px] font-medium text-[var(--accent)] hover:underline shrink-0",children:"返回全库"}):null]})})()}):null,R&&V==="canvas"&&Ve.length>0?C.jsx("div",{className:"absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-full max-w-md sm:max-w-xl px-3 pointer-events-none",children:C.jsxs("div",{className:"pointer-events-auto v2-glass-bar rounded-2xl px-4 py-3 space-y-2.5 shadow-lg v2-spotlight-enter",children:[Me?C.jsxs("div",{"aria-live":"polite",className:"flex items-center justify-between gap-3 border-b border-[var(--border-default)] pb-2",children:[C.jsxs("div",{className:"min-w-0 flex items-center gap-2",children:[C.jsx(fn,{className:Xe("h-3.5 w-3.5 shrink-0",k&&"v2-star-twinkle"),style:{color:Ft?.color??"var(--warm)"}}),C.jsxs("div",{className:"min-w-0 flex items-center gap-1.5",children:[C.jsx("span",{className:"text-xs font-medium text-[var(--warm)] shrink-0",children:qe>=Ve.length&&!k?"星图已点亮":"刚刚点亮"}),C.jsx("span",{className:"text-xs text-[var(--ink-muted)] shrink-0","aria-hidden":"true",children:"·"}),C.jsx(st,{label:`定位并查看「${Me.canonical_label}」`,side:"top",children:C.jsxs("button",{type:"button",onClick:()=>{G(!1),S(!1),ft(Me)},className:"reader-serif text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] truncate transition-colors",children:["「",Me.canonical_label,"」"]})}),Ft?C.jsxs("span",{className:"hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] shrink-0 max-w-32",children:[C.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:Ft.color}}),C.jsx("span",{className:"truncate",children:Ft.label})]}):null,Me.created_at?C.jsx("span",{className:"hidden md:inline text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0",children:Js(Me.created_at)}):null]})]}),C.jsxs("span",{className:"text-xs font-medium text-[var(--ink-secondary)] tabular-nums shrink-0",children:[qe," / ",Ve.length," 颗星辰"]})]}):null,C.jsxs("div",{className:"flex items-center gap-2",children:[C.jsx("button",{type:"button","aria-label":k?"暂停回放":"继续回放",onClick:()=>{!k&&qe>=Ve.length&&z(1),S(W=>!W)},className:"h-7 w-7 inline-flex items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shrink-0",children:k?C.jsx($a,{className:"h-3.5 w-3.5"}):C.jsx(Va,{className:"h-3.5 w-3.5"})}),C.jsx("input",{type:"range","aria-label":"星图生长时间轴",min:1,max:Ve.length,value:qe,onPointerDown:()=>H(!0),onPointerUp:()=>H(!1),onPointerCancel:()=>H(!1),onBlur:()=>H(!1),onChange:W=>{S(!1),z(Number(W.target.value))},className:"flex-1 accent-[var(--accent)] cursor-pointer"}),C.jsx("div",{className:"inline-flex p-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[11px] tabular-nums shrink-0",children:[.5,1,2].map(W=>C.jsxs("button",{type:"button",onClick:()=>w(W),className:Xe("px-1.5 h-5 rounded-full transition-colors",I===W?"bg-[var(--bg-surface)] text-[var(--accent)] font-semibold shadow-xs":"text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"),children:[W,"x"]},W))}),C.jsx(st,{label:P?"已开启镜头跟随点亮星辰":"开启镜头自动跟随",side:"top",children:C.jsx("button",{type:"button","aria-label":"镜头跟随","aria-pressed":P,onClick:()=>L(W=>!W),className:Xe("v2-pressable p-1.5 rounded-full transition-colors",P?"bg-[var(--accent-soft)] text-[var(--accent)]":"text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"),children:C.jsx(dl,{className:"h-3.5 w-3.5"})})}),C.jsx(st,{label:"重新播放",side:"top",children:C.jsx("button",{type:"button","aria-label":"重新播放",onClick:()=>{z(1),S(!0)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(el,{className:"h-3.5 w-3.5"})})}),C.jsx(st,{label:"退出回放",side:"top",children:C.jsx("button",{type:"button","aria-label":"退出回放",onClick:()=>{G(!1),S(!1)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(hn,{className:"h-3.5 w-3.5"})})})]})]})}):null,ne.length>0&&V==="canvas"?C.jsxs("div",{className:"absolute bottom-4 right-4 z-10 v2-glass-bar flex items-center gap-0.5 p-1 rounded-full",children:[C.jsx(st,{label:"缩小星图",side:"top",children:C.jsx(gt,{size:"icon",variant:"ghost","aria-label":"缩小星图",onClick:()=>g.current?.zoomOut(),className:"h-7 w-7",children:C.jsx(tl,{className:"h-3.5 w-3.5"})})}),C.jsx(st,{label:"放大星图",side:"top",children:C.jsx(gt,{size:"icon",variant:"ghost","aria-label":"放大星图",onClick:()=>g.current?.zoomIn(),className:"h-7 w-7",children:C.jsx(Wa,{className:"h-3.5 w-3.5"})})}),C.jsx(st,{label:"适配视野",side:"top",children:C.jsx(gt,{size:"icon",variant:"ghost","aria-label":"适配视野",onClick:()=>g.current?.fit(),className:"h-7 w-7",children:C.jsx(cl,{className:"h-3.5 w-3.5"})})})]}):null]}),Ce&&it?C.jsxs("aside",{"aria-label":"概念详情","data-side":"right","data-state":"open",className:"v2-sheet-content w-80 shrink-0 border-l border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden",children:[C.jsxs("div",{className:"h-11 px-4 flex items-center justify-between border-b border-[var(--border-default)] shrink-0",children:[C.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念详情"}),C.jsx(st,{label:"关闭概念详情",side:"left",children:C.jsx("button",{type:"button","aria-label":"关闭概念详情",onClick:()=>ft(null),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(hn,{className:"h-4 w-4"})})})]}),C.jsxs("div",{className:"flex-1 overflow-y-auto p-4 space-y-4",children:[C.jsxs("div",{className:"space-y-2",children:[C.jsx("h3",{className:"reader-serif text-lg font-semibold text-[var(--ink-primary)] leading-snug",children:Ce.canonical_label}),C.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[bt?C.jsxs(gn,{variant:"neutral",children:[C.jsx("i",{className:"h-1.5 w-1.5 rotate-45 inline-block shrink-0",style:{backgroundColor:bt.color}}),C.jsx("span",{className:"truncate max-w-36",children:bt.label})]}):null,C.jsx(gn,{variant:it.badgeVariant,children:it.badgeLabel}),C.jsxs(gn,{variant:"neutral",className:"tabular-nums",children:["连接度 ",it.degree]})]})]}),C.jsxs("section",{"aria-label":"概念洞察与伴读入口",className:"v2-section-group p-3.5 space-y-3",children:[C.jsxs("div",{className:"grid grid-cols-3 gap-2 text-center",children:[C.jsxs("div",{className:"rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5",children:[C.jsx("p",{className:"text-[11px] text-[var(--ink-muted)]",children:"跨资料频次"}),C.jsx("p",{className:"mt-0.5 text-xs font-semibold tabular-nums text-[var(--ink-primary)]",children:it.sourceCount!=null?`${it.sourceCount} 篇`:`${it.mentionCount} 次`})]}),C.jsxs("div",{className:"rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5",children:[C.jsx("p",{className:"text-[11px] text-[var(--ink-muted)]",children:"沉淀状态"}),C.jsx("p",{className:"mt-0.5 text-xs font-semibold text-[var(--ink-primary)] truncate",children:it.shortLabel})]}),C.jsxs("div",{className:"rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] px-2 py-1.5",children:[C.jsx("p",{className:"text-[11px] text-[var(--ink-muted)]",children:"关联连接度"}),C.jsxs("p",{className:"mt-0.5 text-xs font-semibold tabular-nums text-[var(--ink-primary)]",children:[it.degree," 条"]})]})]}),C.jsx("p",{className:"text-xs text-[var(--ink-muted)] leading-relaxed",children:it.hintText}),C.jsxs("div",{className:"space-y-2",children:[C.jsxs(Nt,{to:`/ask?question=${encodeURIComponent(`请结合我的全部资料，系统梳理「${Ce.canonical_label}」的定义、核心机制、关联概念与原文依据。`)}`,className:"v2-pressable w-full h-9 px-3.5 rounded-full inline-flex items-center justify-center gap-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors",children:[C.jsx(fn,{className:"h-3.5 w-3.5"}),C.jsx("span",{children:"伴读深挖此概念"}),C.jsx(nl,{className:"h-3.5 w-3.5"})]}),_&&_.mentions.length>0?C.jsxs(Nt,{to:Oa({graph:_.mentions[0].graph_id,focus:_.mentions[0].node_id}),className:"v2-pressable w-full h-8 px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:[C.jsx(mr,{className:"h-3.5 w-3.5 text-[var(--accent)]"}),C.jsx("span",{children:"在白板中定位此概念"})]}):null]})]}),V==="canvas"?C.jsxs("div",{className:"flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1.5",children:[C.jsx("span",{className:"pl-2 text-xs text-[var(--ink-secondary)]",children:"星团聚焦范围"}),C.jsx(Ha,{value:String(A),onValueChange:W=>D(Number(W)),ariaLabel:"星团聚焦范围",items:[{value:"1",label:"1 跳邻域"},{value:"2",label:"2 跳邻域"}]})]}):null,Ce.summary||Ce.description?C.jsx("p",{className:"text-sm text-[var(--ink-secondary)] leading-relaxed",children:Ce.summary||Ce.description}):null,b?C.jsxs("div",{className:"py-4 flex items-center gap-2 text-xs text-[var(--ink-muted)]",children:[C.jsx(br,{className:"h-3.5 w-3.5 animate-spin"}),"加载出处与关联…"]}):_?C.jsxs(C.Fragment,{children:[_.mentions.length>0?C.jsxs("div",{className:"space-y-2",children:[C.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["来源出处（",_.mentions.length,"）"]}),C.jsx("ul",{className:"space-y-1.5",children:_.mentions.map(W=>C.jsx("li",{children:C.jsxs(Nt,{to:Oa({graph:W.graph_id,focus:W.node_id}),className:"v2-paper-card block p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors",children:[C.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-primary)]",children:[C.jsx("span",{className:"truncate",children:W.graph_title}),C.jsx(hl,{className:"h-3 w-3 text-[var(--ink-muted)] shrink-0"})]}),W.note?C.jsx("p",{className:"mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2",children:W.note}):null]})},`${W.graph_id}-${W.node_id}`))})]}):null,_.links.length>0?C.jsxs("div",{className:"space-y-2",children:[C.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["相连概念（",_.links.length,"）"]}),C.jsx("div",{className:"space-y-1.5",children:_.links.slice(0,12).map(W=>{const J=W.from_concept===Ce.id?W.to_concept:W.from_concept,he=ne.find(Fe=>Fe.id===J);return he?C.jsxs("button",{type:"button",onClick:()=>ft(he),className:"v2-paper-card v2-pressable w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-xs flex items-center justify-between gap-2",children:[C.jsx("span",{className:"truncate font-medium text-[var(--ink-primary)]",children:he.canonical_label}),C.jsxs(gn,{variant:"brand",children:[bo(W.relation_type),W.status==="confirmed"?" · 已确认":" · 待确认"]})]},W.id):null})})]}):null]}):null]})]}):null]})]})})}export{kg as default};
