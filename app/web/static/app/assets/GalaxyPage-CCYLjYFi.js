import{c as Un,aV as Hr,r as ae,aY as Ft,aT as qi,j as C,H as vs,aZ as ps,n as ms,u as Qn,a_ as bs,D as ys,B as ot,X as qt,L as Jn,as as fa,I as ga,g as er,ay as xs,q as _s,x as bt,S as Xt,P as va,t as pa,d as qe,R as Ts,a$ as Ss,a2 as Es,y as ws,K as As,b0 as Rs,A as Ds,aw as ma,e as ba}from"./index--Xr8-2CO.js";import{B as Yt}from"./Badge-DLGtqMWn.js";import{G as Cs}from"./EmptyIllustrations-BknB9RAC.js";import{P as ks,a as Ls,b as Ps}from"./Popover-DsVtUvD0.js";import{C as ya}from"./Select-DjHJ2eK2.js";import{A as xa}from"./Tabs-A0VJtNda.js";import{T as Is,S as Qe}from"./Tooltip-DzKdkLlj.js";import{m as pn}from"./motion-eEC_Nzb1.js";import{L as Fs}from"./list-CogJySfU.js";import{M as Ns}from"./maximize-2-DT6Pklx9.js";import{E as Gs}from"./external-link-BL5oAa27.js";import"./index-B5rE7o8p.js";import"./index-CIdvz3Zb.js";import"./index-aR4cDiiP.js";import"./index-DSDxDzts.js";import"./index-i53AkEEb.js";import"./check-BS87MPcK.js";const Xi={name:"crosshair",size:24,node:[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"22",x2:"18",y1:"12",y2:"12",key:"l9bcsi"}],["line",{x1:"6",x2:"2",y1:"12",y2:"12",key:"13hhkx"}],["line",{x1:"12",x2:"12",y1:"6",y2:"2",key:"10w3f3"}],["line",{x1:"12",x2:"12",y1:"22",y2:"18",key:"15g9kq"}]]};Xi.node;const zs=Un(Xi);const Yi={name:"pause",size:24,node:[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1",key:"kaeet6"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1",key:"1wsw3u"}]]};Yi.node;const _a=Un(Yi);const Ki={name:"play",size:24,node:[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",key:"10ikf1"}]]};Ki.node;const Ta=Un(Ki);const Zi={name:"route",size:24,node:[["path",{d:"M9 5h8.5a1 1 0 010 7h-11a1 1 0 000 7H15",key:"1r1aam"}],["circle",{cx:"18",cy:"19",r:"3",key:"1xt0gg"}],["circle",{cx:"6",cy:"5",r:"3",key:"151irh"}]]};Zi.node;const Ms=Un(Zi);var mn={exports:{}},Sa;function Ws(){if(Sa)return mn.exports;Sa=1;var r=typeof Reflect=="object"?Reflect:null,n=r&&typeof r.apply=="function"?r.apply:function(x,T,A){return Function.prototype.apply.call(x,T,A)},t;r&&typeof r.ownKeys=="function"?t=r.ownKeys:Object.getOwnPropertySymbols?t=function(x){return Object.getOwnPropertyNames(x).concat(Object.getOwnPropertySymbols(x))}:t=function(x){return Object.getOwnPropertyNames(x)};function e(v){console&&console.warn&&console.warn(v)}var a=Number.isNaN||function(x){return x!==x};function i(){i.init.call(this)}mn.exports=i,mn.exports.once=g,i.EventEmitter=i,i.prototype._events=void 0,i.prototype._eventsCount=0,i.prototype._maxListeners=void 0;var s=10;function o(v){if(typeof v!="function")throw new TypeError('The "listener" argument must be of type Function. Received type '+typeof v)}Object.defineProperty(i,"defaultMaxListeners",{enumerable:!0,get:function(){return s},set:function(v){if(typeof v!="number"||v<0||a(v))throw new RangeError('The value of "defaultMaxListeners" is out of range. It must be a non-negative number. Received '+v+".");s=v}}),i.init=function(){(this._events===void 0||this._events===Object.getPrototypeOf(this)._events)&&(this._events=Object.create(null),this._eventsCount=0),this._maxListeners=this._maxListeners||void 0},i.prototype.setMaxListeners=function(x){if(typeof x!="number"||x<0||a(x))throw new RangeError('The value of "n" is out of range. It must be a non-negative number. Received '+x+".");return this._maxListeners=x,this};function l(v){return v._maxListeners===void 0?i.defaultMaxListeners:v._maxListeners}i.prototype.getMaxListeners=function(){return l(this)},i.prototype.emit=function(x){for(var T=[],A=1;A<arguments.length;A++)T.push(arguments[A]);var w=x==="error",R=this._events;if(R!==void 0)w=w&&R.error===void 0;else if(!w)return!1;if(w){var D;if(T.length>0&&(D=T[0]),D instanceof Error)throw D;var G=new Error("Unhandled error."+(D?" ("+D.message+")":""));throw G.context=D,G}var k=R[x];if(k===void 0)return!1;if(typeof k=="function")n(k,this,T);else for(var S=k.length,N=p(k,S),A=0;A<S;++A)n(N[A],this,T);return!0};function u(v,x,T,A){var w,R,D;if(o(T),R=v._events,R===void 0?(R=v._events=Object.create(null),v._eventsCount=0):(R.newListener!==void 0&&(v.emit("newListener",x,T.listener?T.listener:T),R=v._events),D=R[x]),D===void 0)D=R[x]=T,++v._eventsCount;else if(typeof D=="function"?D=R[x]=A?[T,D]:[D,T]:A?D.unshift(T):D.push(T),w=l(v),w>0&&D.length>w&&!D.warned){D.warned=!0;var G=new Error("Possible EventEmitter memory leak detected. "+D.length+" "+String(x)+" listeners added. Use emitter.setMaxListeners() to increase limit");G.name="MaxListenersExceededWarning",G.emitter=v,G.type=x,G.count=D.length,e(G)}return v}i.prototype.addListener=function(x,T){return u(this,x,T,!1)},i.prototype.on=i.prototype.addListener,i.prototype.prependListener=function(x,T){return u(this,x,T,!0)};function d(){if(!this.fired)return this.target.removeListener(this.type,this.wrapFn),this.fired=!0,arguments.length===0?this.listener.call(this.target):this.listener.apply(this.target,arguments)}function c(v,x,T){var A={fired:!1,wrapFn:void 0,target:v,type:x,listener:T},w=d.bind(A);return w.listener=T,A.wrapFn=w,w}i.prototype.once=function(x,T){return o(T),this.on(x,c(this,x,T)),this},i.prototype.prependOnceListener=function(x,T){return o(T),this.prependListener(x,c(this,x,T)),this},i.prototype.removeListener=function(x,T){var A,w,R,D,G;if(o(T),w=this._events,w===void 0)return this;if(A=w[x],A===void 0)return this;if(A===T||A.listener===T)--this._eventsCount===0?this._events=Object.create(null):(delete w[x],w.removeListener&&this.emit("removeListener",x,A.listener||T));else if(typeof A!="function"){for(R=-1,D=A.length-1;D>=0;D--)if(A[D]===T||A[D].listener===T){G=A[D].listener,R=D;break}if(R<0)return this;R===0?A.shift():_(A,R),A.length===1&&(w[x]=A[0]),w.removeListener!==void 0&&this.emit("removeListener",x,G||T)}return this},i.prototype.off=i.prototype.removeListener,i.prototype.removeAllListeners=function(x){var T,A,w;if(A=this._events,A===void 0)return this;if(A.removeListener===void 0)return arguments.length===0?(this._events=Object.create(null),this._eventsCount=0):A[x]!==void 0&&(--this._eventsCount===0?this._events=Object.create(null):delete A[x]),this;if(arguments.length===0){var R=Object.keys(A),D;for(w=0;w<R.length;++w)D=R[w],D!=="removeListener"&&this.removeAllListeners(D);return this.removeAllListeners("removeListener"),this._events=Object.create(null),this._eventsCount=0,this}if(T=A[x],typeof T=="function")this.removeListener(x,T);else if(T!==void 0)for(w=T.length-1;w>=0;w--)this.removeListener(x,T[w]);return this};function h(v,x,T){var A=v._events;if(A===void 0)return[];var w=A[x];return w===void 0?[]:typeof w=="function"?T?[w.listener||w]:[w]:T?m(w):p(w,w.length)}i.prototype.listeners=function(x){return h(this,x,!0)},i.prototype.rawListeners=function(x){return h(this,x,!1)},i.listenerCount=function(v,x){return typeof v.listenerCount=="function"?v.listenerCount(x):f.call(v,x)},i.prototype.listenerCount=f;function f(v){var x=this._events;if(x!==void 0){var T=x[v];if(typeof T=="function")return 1;if(T!==void 0)return T.length}return 0}i.prototype.eventNames=function(){return this._eventsCount>0?t(this._events):[]};function p(v,x){for(var T=new Array(x),A=0;A<x;++A)T[A]=v[A];return T}function _(v,x){for(;x+1<v.length;x++)v[x]=v[x+1];v.pop()}function m(v){for(var x=new Array(v.length),T=0;T<x.length;++T)x[T]=v[T].listener||v[T];return x}function g(v,x){return new Promise(function(T,A){function w(D){v.removeListener(x,R),A(D)}function R(){typeof v.removeListener=="function"&&v.removeListener("error",w),T([].slice.call(arguments))}y(v,x,R,{once:!0}),x!=="error"&&b(v,w,{once:!0})})}function b(v,x,T){typeof v.on=="function"&&y(v,"error",x,T)}function y(v,x,T,A){if(typeof v.on=="function")A.once?v.once(x,T):v.on(x,T);else if(typeof v.addEventListener=="function")v.addEventListener(x,function w(R){A.once&&v.removeEventListener(x,w),T(R)});else throw new TypeError('The "emitter" argument must be of type EventEmitter. Received type '+typeof v)}return mn.exports}var $r=Ws();function Bs(){const r=arguments[0];for(let n=1,t=arguments.length;n<t;n++)if(arguments[n])for(const e in arguments[n])r[e]=arguments[n][e];return r}let Ge=Bs;typeof Object.assign=="function"&&(Ge=Object.assign);function Ke(r,n,t,e){const a=r._nodes.get(n);let i=null;return a&&(e==="mixed"?i=a.out&&a.out[t]||a.undirected&&a.undirected[t]:e==="directed"?i=a.out&&a.out[t]:i=a.undirected&&a.undirected[t]),i}function Be(r){return typeof r=="object"&&r!==null}function Qi(r){let n;for(n in r)return!1;return!0}function Xe(r,n,t){Object.defineProperty(r,n,{enumerable:!1,configurable:!1,writable:!0,value:t})}function Je(r,n,t){const e={enumerable:!0,configurable:!0};typeof t=="function"?e.get=t:(e.value=t,e.writable=!1),Object.defineProperty(r,n,e)}function Ea(r){return!(!Be(r)||r.attributes&&!Array.isArray(r.attributes))}function Os(){let r=Math.floor(Math.random()*256)&255;return()=>r++}function lt(){const r=arguments;let n=null,t=-1;return{[Symbol.iterator](){return this},next(){let e=null;do{if(n===null){if(t++,t>=r.length)return{done:!0};n=r[t][Symbol.iterator]()}if(e=n.next(),e.done){n=null;continue}break}while(!0);return e}}}function Ot(){return{[Symbol.iterator](){return this},next(){return{done:!0}}}}class Vr extends Error{constructor(n){super(),this.name="GraphError",this.message=n}}class Z extends Vr{constructor(n){super(n),this.name="InvalidArgumentsGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,Z.prototype.constructor)}}class X extends Vr{constructor(n){super(n),this.name="NotFoundGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,X.prototype.constructor)}}class de extends Vr{constructor(n){super(n),this.name="UsageGraphError",typeof Error.captureStackTrace=="function"&&Error.captureStackTrace(this,de.prototype.constructor)}}function Ji(r,n){this.key=r,this.attributes=n,this.clear()}Ji.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.undirectedDegree=0,this.undirectedLoops=0,this.directedLoops=0,this.in={},this.out={},this.undirected={}};function eo(r,n){this.key=r,this.attributes=n,this.clear()}eo.prototype.clear=function(){this.inDegree=0,this.outDegree=0,this.directedLoops=0,this.in={},this.out={}};function to(r,n){this.key=r,this.attributes=n,this.clear()}to.prototype.clear=function(){this.undirectedDegree=0,this.undirectedLoops=0,this.undirected={}};function Ut(r,n,t,e,a){this.key=n,this.attributes=a,this.undirected=r,this.source=t,this.target=e}Ut.prototype.attach=function(){let r="out",n="in";this.undirected&&(r=n="undirected");const t=this.source.key,e=this.target.key;this.source[r][e]=this,!(this.undirected&&t===e)&&(this.target[n][t]=this)};Ut.prototype.attachMulti=function(){let r="out",n="in";const t=this.source.key,e=this.target.key;this.undirected&&(r=n="undirected");const a=this.source[r],i=a[e];if(typeof i>"u"){a[e]=this,this.undirected&&t===e||(this.target[n][t]=this);return}i.previous=this,this.next=i,a[e]=this,this.target[n][t]=this};Ut.prototype.detach=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),delete this.source[t][n],delete this.target[e][r]};Ut.prototype.detachMulti=function(){const r=this.source.key,n=this.target.key;let t="out",e="in";this.undirected&&(t=e="undirected"),this.previous===void 0?this.next===void 0?(delete this.source[t][n],delete this.target[e][r]):(this.next.previous=void 0,this.source[t][n]=this.next,this.target[e][r]=this.next):(this.previous.next=this.next,this.next!==void 0&&(this.next.previous=this.previous))};const no=0,ro=1,Us=2,ao=3;function ut(r,n,t,e,a,i,s){let o,l,u,d;if(e=""+e,t===no){if(o=r._nodes.get(e),!o)throw new X(`Graph.${n}: could not find the "${e}" node in the graph.`);u=a,d=i}else if(t===ao){if(a=""+a,l=r._edges.get(a),!l)throw new X(`Graph.${n}: could not find the "${a}" edge in the graph.`);const c=l.source.key,h=l.target.key;if(e===c)o=l.target;else if(e===h)o=l.source;else throw new X(`Graph.${n}: the "${e}" node is not attached to the "${a}" edge (${c}, ${h}).`);u=i,d=s}else{if(l=r._edges.get(e),!l)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`);t===ro?o=l.source:o=l.target,u=a,d=i}return[o,u,d]}function js(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);return s.attributes[o]}}function Hs(r,n,t){r.prototype[n]=function(e,a){const[i]=ut(this,n,t,e,a);return i.attributes}}function $s(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);return s.attributes.hasOwnProperty(o)}}function Vs(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=ut(this,n,t,e,a,i,s);return o.attributes[l]=u,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function qs(r,n,t){r.prototype[n]=function(e,a,i,s){const[o,l,u]=ut(this,n,t,e,a,i,s);if(typeof u!="function")throw new Z(`Graph.${n}: updater should be a function.`);const d=o.attributes,c=u(d[l]);return d[l]=c,this.emit("nodeAttributesUpdated",{key:o.key,type:"set",attributes:o.attributes,name:l}),this}}function Xs(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);return delete s.attributes[o],this.emit("nodeAttributesUpdated",{key:s.key,type:"remove",attributes:s.attributes,name:o}),this}}function Ys(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);if(!Be(o))throw new Z(`Graph.${n}: provided attributes are not a plain object.`);return s.attributes=o,this.emit("nodeAttributesUpdated",{key:s.key,type:"replace",attributes:s.attributes}),this}}function Ks(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);if(!Be(o))throw new Z(`Graph.${n}: provided attributes are not a plain object.`);return Ge(s.attributes,o),this.emit("nodeAttributesUpdated",{key:s.key,type:"merge",attributes:s.attributes,data:o}),this}}function Zs(r,n,t){r.prototype[n]=function(e,a,i){const[s,o]=ut(this,n,t,e,a,i);if(typeof o!="function")throw new Z(`Graph.${n}: provided updater is not a function.`);return s.attributes=o(s.attributes),this.emit("nodeAttributesUpdated",{key:s.key,type:"update",attributes:s.attributes}),this}}const Qs=[{name:r=>`get${r}Attribute`,attacher:js},{name:r=>`get${r}Attributes`,attacher:Hs},{name:r=>`has${r}Attribute`,attacher:$s},{name:r=>`set${r}Attribute`,attacher:Vs},{name:r=>`update${r}Attribute`,attacher:qs},{name:r=>`remove${r}Attribute`,attacher:Xs},{name:r=>`replace${r}Attributes`,attacher:Ys},{name:r=>`merge${r}Attributes`,attacher:Ks},{name:r=>`update${r}Attributes`,attacher:Zs}];function Js(r){Qs.forEach(function({name:n,attacher:t}){t(r,n("Node"),no),t(r,n("Source"),ro),t(r,n("Target"),Us),t(r,n("Opposite"),ao)})}function el(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new de(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new de(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ke(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new de(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes[a]}}function tl(r,n,t){r.prototype[n]=function(e){let a;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new de(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>1){if(this.multi)throw new de(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const i=""+e,s=""+arguments[1];if(a=Ke(this,i,s,t),!a)throw new X(`Graph.${n}: could not find an edge for the given path ("${i}" - "${s}").`)}else{if(t!=="mixed")throw new de(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,a=this._edges.get(e),!a)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return a.attributes}}function nl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new de(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new de(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ke(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new de(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return i.attributes.hasOwnProperty(a)}}function rl(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new de(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new de(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=Ke(this,o,l,t),!s)throw new X(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new de(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return s.attributes[a]=i,this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function al(r,n,t){r.prototype[n]=function(e,a,i){let s;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new de(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>3){if(this.multi)throw new de(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const o=""+e,l=""+a;if(a=arguments[2],i=arguments[3],s=Ke(this,o,l,t),!s)throw new X(`Graph.${n}: could not find an edge for the given path ("${o}" - "${l}").`)}else{if(t!=="mixed")throw new de(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,s=this._edges.get(e),!s)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof i!="function")throw new Z(`Graph.${n}: updater should be a function.`);return s.attributes[a]=i(s.attributes[a]),this.emit("edgeAttributesUpdated",{key:s.key,type:"set",attributes:s.attributes,name:a}),this}}function il(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new de(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new de(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ke(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new de(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}return delete i.attributes[a],this.emit("edgeAttributesUpdated",{key:i.key,type:"remove",attributes:i.attributes,name:a}),this}}function ol(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new de(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new de(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ke(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new de(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!Be(a))throw new Z(`Graph.${n}: provided attributes are not a plain object.`);return i.attributes=a,this.emit("edgeAttributesUpdated",{key:i.key,type:"replace",attributes:i.attributes}),this}}function sl(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new de(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new de(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ke(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new de(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(!Be(a))throw new Z(`Graph.${n}: provided attributes are not a plain object.`);return Ge(i.attributes,a),this.emit("edgeAttributesUpdated",{key:i.key,type:"merge",attributes:i.attributes,data:a}),this}}function ll(r,n,t){r.prototype[n]=function(e,a){let i;if(this.type!=="mixed"&&t!=="mixed"&&t!==this.type)throw new de(`Graph.${n}: cannot find this type of edges in your ${this.type} graph.`);if(arguments.length>2){if(this.multi)throw new de(`Graph.${n}: cannot use a {source,target} combo when asking about an edge's attributes in a MultiGraph since we cannot infer the one you want information about.`);const s=""+e,o=""+a;if(a=arguments[2],i=Ke(this,s,o,t),!i)throw new X(`Graph.${n}: could not find an edge for the given path ("${s}" - "${o}").`)}else{if(t!=="mixed")throw new de(`Graph.${n}: calling this method with only a key (vs. a source and target) does not make sense since an edge with this key could have the other type.`);if(e=""+e,i=this._edges.get(e),!i)throw new X(`Graph.${n}: could not find the "${e}" edge in the graph.`)}if(typeof a!="function")throw new Z(`Graph.${n}: provided updater is not a function.`);return i.attributes=a(i.attributes),this.emit("edgeAttributesUpdated",{key:i.key,type:"update",attributes:i.attributes}),this}}const ul=[{name:r=>`get${r}Attribute`,attacher:el},{name:r=>`get${r}Attributes`,attacher:tl},{name:r=>`has${r}Attribute`,attacher:nl},{name:r=>`set${r}Attribute`,attacher:rl},{name:r=>`update${r}Attribute`,attacher:al},{name:r=>`remove${r}Attribute`,attacher:il},{name:r=>`replace${r}Attributes`,attacher:ol},{name:r=>`merge${r}Attributes`,attacher:sl},{name:r=>`update${r}Attributes`,attacher:ll}];function dl(r){ul.forEach(function({name:n,attacher:t}){t(r,n("Edge"),"mixed"),t(r,n("DirectedEdge"),"directed"),t(r,n("UndirectedEdge"),"undirected")})}const cl=[{name:"edges",type:"mixed"},{name:"inEdges",type:"directed",direction:"in"},{name:"outEdges",type:"directed",direction:"out"},{name:"inboundEdges",type:"mixed",direction:"in"},{name:"outboundEdges",type:"mixed",direction:"out"},{name:"directedEdges",type:"directed"},{name:"undirectedEdges",type:"undirected"}];function hl(r,n,t,e){let a=!1;for(const i in n){if(i===e)continue;const s=n[i];if(a=t(s.key,s.attributes,s.source.key,s.target.key,s.source.attributes,s.target.attributes,s.undirected),r&&a)return s.key}}function fl(r,n,t,e){let a,i,s,o=!1;for(const l in n)if(l!==e){a=n[l];do{if(i=a.source,s=a.target,o=t(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected),r&&o)return a.key;a=a.next}while(a!==void 0)}}function tr(r,n){const t=Object.keys(r),e=t.length;let a,i=0;return{[Symbol.iterator](){return this},next(){do if(a)a=a.next;else{if(i>=e)return{done:!0};const s=t[i++];if(s===n){a=void 0;continue}a=r[s]}while(!a);return{done:!1,value:{edge:a.key,attributes:a.attributes,source:a.source.key,target:a.target.key,sourceAttributes:a.source.attributes,targetAttributes:a.target.attributes,undirected:a.undirected}}}}}function gl(r,n,t,e){const a=n[t];if(!a)return;const i=a.source,s=a.target;if(e(a.key,a.attributes,i.key,s.key,i.attributes,s.attributes,a.undirected)&&r)return a.key}function vl(r,n,t,e){let a=n[t];if(!a)return;let i=!1;do{if(i=e(a.key,a.attributes,a.source.key,a.target.key,a.source.attributes,a.target.attributes,a.undirected),r&&i)return a.key;a=a.next}while(a!==void 0)}function nr(r,n){let t=r[n];if(t.next!==void 0)return{[Symbol.iterator](){return this},next(){if(!t)return{done:!0};const a={edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected};return t=t.next,{done:!1,value:a}}};let e=!1;return{[Symbol.iterator](){return this},next(){return e===!0?{done:!0}:(e=!0,{done:!1,value:{edge:t.key,attributes:t.attributes,source:t.source.key,target:t.target.key,sourceAttributes:t.source.attributes,targetAttributes:t.target.attributes,undirected:t.undirected}})}}}function pl(r,n){if(r.size===0)return[];if(n==="mixed"||n===r.type)return Array.from(r._edges.keys());const t=n==="undirected"?r.undirectedSize:r.directedSize,e=new Array(t),a=n==="undirected",i=r._edges.values();let s=0,o,l;for(;o=i.next(),o.done!==!0;)l=o.value,l.undirected===a&&(e[s++]=l.key);return e}function io(r,n,t,e){if(n.size===0)return;const a=t!=="mixed"&&t!==n.type,i=t==="undirected";let s,o,l=!1;const u=n._edges.values();for(;s=u.next(),s.done!==!0;){if(o=s.value,a&&o.undirected!==i)continue;const{key:d,attributes:c,source:h,target:f}=o;if(l=e(d,c,h.key,f.key,h.attributes,f.attributes,o.undirected),r&&l)return d}}function ml(r,n){if(r.size===0)return Ot();const t=n!=="mixed"&&n!==r.type,e=n==="undirected",a=r._edges.values();return{[Symbol.iterator](){return this},next(){let i,s;for(;;){if(i=a.next(),i.done)return i;if(s=i.value,!(t&&s.undirected!==e))break}return{value:{edge:s.key,attributes:s.attributes,source:s.source.key,target:s.target.key,sourceAttributes:s.source.attributes,targetAttributes:s.target.attributes,undirected:s.undirected},done:!1}}}}function qr(r,n,t,e,a,i){const s=n?fl:hl;let o;if(t!=="undirected"&&(e!=="out"&&(o=s(r,a.in,i),r&&o)||e!=="in"&&(o=s(r,a.out,i,e?void 0:a.key),r&&o))||t!=="directed"&&(o=s(r,a.undirected,i),r&&o))return o}function bl(r,n,t,e){const a=[];return qr(!1,r,n,t,e,function(i){a.push(i)}),a}function yl(r,n,t){let e=Ot();return r!=="undirected"&&(n!=="out"&&typeof t.in<"u"&&(e=lt(e,tr(t.in))),n!=="in"&&typeof t.out<"u"&&(e=lt(e,tr(t.out,n?void 0:t.key)))),r!=="directed"&&typeof t.undirected<"u"&&(e=lt(e,tr(t.undirected))),e}function Xr(r,n,t,e,a,i,s){const o=t?vl:gl;let l;if(n!=="undirected"&&(typeof a.in<"u"&&e!=="out"&&(l=o(r,a.in,i,s),r&&l)||typeof a.out<"u"&&e!=="in"&&(e||a.key!==i)&&(l=o(r,a.out,i,s),r&&l))||n!=="directed"&&typeof a.undirected<"u"&&(l=o(r,a.undirected,i,s),r&&l))return l}function xl(r,n,t,e,a){const i=[];return Xr(!1,r,n,t,e,a,function(s){i.push(s)}),i}function _l(r,n,t,e){let a=Ot();return r!=="undirected"&&(typeof t.in<"u"&&n!=="out"&&e in t.in&&(a=lt(a,nr(t.in,e))),typeof t.out<"u"&&n!=="in"&&e in t.out&&(n||t.key!==e)&&(a=lt(a,nr(t.out,e)))),r!=="directed"&&typeof t.undirected<"u"&&e in t.undirected&&(a=lt(a,nr(t.undirected,e))),a}function Tl(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i,s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];if(!arguments.length)return pl(this,e);if(arguments.length===1){i=""+i;const o=this._nodes.get(i);if(typeof o>"u")throw new X(`Graph.${t}: could not find the "${i}" node in the graph.`);return bl(this.multi,e==="mixed"?this.type:e,a,o)}if(arguments.length===2){i=""+i,s=""+s;const o=this._nodes.get(i);if(!o)throw new X(`Graph.${t}:  could not find the "${i}" source node in the graph.`);if(!this._nodes.has(s))throw new X(`Graph.${t}:  could not find the "${s}" target node in the graph.`);return xl(e,this.multi,a,o,s)}throw new Z(`Graph.${t}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function Sl(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d,c){if(!(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)){if(arguments.length===1)return c=u,io(!1,this,e,c);if(arguments.length===2){u=""+u,c=d;const h=this._nodes.get(u);if(typeof h>"u")throw new X(`Graph.${i}: could not find the "${u}" node in the graph.`);return qr(!1,this.multi,e==="mixed"?this.type:e,a,h,c)}if(arguments.length===3){u=""+u,d=""+d;const h=this._nodes.get(u);if(!h)throw new X(`Graph.${i}:  could not find the "${u}" source node in the graph.`);if(!this._nodes.has(d))throw new X(`Graph.${i}:  could not find the "${d}" target node in the graph.`);return Xr(!1,e,this.multi,a,h,d,c)}throw new Z(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)}};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop();let c;if(u.length===0){let h=0;e!=="directed"&&(h+=this.undirectedSize),e!=="undirected"&&(h+=this.directedSize),c=new Array(h);let f=0;u.push((p,_,m,g,b,y,v)=>{c[f++]=d(p,_,m,g,b,y,v)})}else c=[],u.push((h,f,p,_,m,g,b)=>{c.push(d(h,f,p,_,m,g,b))});return this[i].apply(this,u),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(){const u=Array.prototype.slice.call(arguments),d=u.pop(),c=[];return u.push((h,f,p,_,m,g,b)=>{d(h,f,p,_,m,g,b)&&c.push(h)}),this[i].apply(this,u),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(){let u=Array.prototype.slice.call(arguments);if(u.length<2||u.length>4)throw new Z(`Graph.${l}: invalid number of arguments (expecting 2, 3 or 4 and got ${u.length}).`);if(typeof u[u.length-1]=="function"&&typeof u[u.length-2]!="function")throw new Z(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let d,c;u.length===2?(d=u[0],c=u[1],u=[]):u.length===3?(d=u[1],c=u[2],u=[u[0]]):u.length===4&&(d=u[2],c=u[3],u=[u[0],u[1]]);let h=c;return u.push((f,p,_,m,g,b,y)=>{h=d(h,f,p,_,m,g,b,y)}),this[i].apply(this,u),h}}function El(r,n){const{name:t,type:e,direction:a}=n,i="find"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(l,u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return!1;if(arguments.length===1)return d=l,io(!0,this,e,d);if(arguments.length===2){l=""+l,d=u;const c=this._nodes.get(l);if(typeof c>"u")throw new X(`Graph.${i}: could not find the "${l}" node in the graph.`);return qr(!0,this.multi,e==="mixed"?this.type:e,a,c,d)}if(arguments.length===3){l=""+l,u=""+u;const c=this._nodes.get(l);if(!c)throw new X(`Graph.${i}:  could not find the "${l}" source node in the graph.`);if(!this._nodes.has(u))throw new X(`Graph.${i}:  could not find the "${u}" target node in the graph.`);return Xr(!0,e,this.multi,a,c,u,d)}throw new Z(`Graph.${i}: too many arguments (expecting 1, 2 or 3 and got ${arguments.length}).`)};const s="some"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[s]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,f,p,_,m,g)=>u(c,h,f,p,_,m,g)),!!this[i].apply(this,l)};const o="every"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[o]=function(){const l=Array.prototype.slice.call(arguments),u=l.pop();return l.push((c,h,f,p,_,m,g)=>!u(c,h,f,p,_,m,g)),!this[i].apply(this,l)}}function wl(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s,o){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return Ot();if(!arguments.length)return ml(this,e);if(arguments.length===1){s=""+s;const l=this._nodes.get(s);if(!l)throw new X(`Graph.${i}: could not find the "${s}" node in the graph.`);return yl(e,a,l)}if(arguments.length===2){s=""+s,o=""+o;const l=this._nodes.get(s);if(!l)throw new X(`Graph.${i}:  could not find the "${s}" source node in the graph.`);if(!this._nodes.has(o))throw new X(`Graph.${i}:  could not find the "${o}" target node in the graph.`);return _l(e,a,l,o)}throw new Z(`Graph.${i}: too many arguments (expecting 0, 1 or 2 and got ${arguments.length}).`)}}function Al(r){cl.forEach(n=>{Tl(r,n),Sl(r,n),El(r,n),wl(r,n)})}const Rl=[{name:"neighbors",type:"mixed"},{name:"inNeighbors",type:"directed",direction:"in"},{name:"outNeighbors",type:"directed",direction:"out"},{name:"inboundNeighbors",type:"mixed",direction:"in"},{name:"outboundNeighbors",type:"mixed",direction:"out"},{name:"directedNeighbors",type:"directed"},{name:"undirectedNeighbors",type:"undirected"}];function jn(){this.A=null,this.B=null}jn.prototype.wrap=function(r){this.A===null?this.A=r:this.B===null&&(this.B=r)};jn.prototype.has=function(r){return this.A!==null&&r in this.A||this.B!==null&&r in this.B};function Kt(r,n,t,e,a){for(const i in e){const s=e[i],o=s.source,l=s.target,u=o===t?l:o;if(n&&n.has(u.key))continue;const d=a(u.key,u.attributes);if(r&&d)return u.key}}function Yr(r,n,t,e,a){if(n!=="mixed"){if(n==="undirected")return Kt(r,null,e,e.undirected,a);if(typeof t=="string")return Kt(r,null,e,e[t],a)}const i=new jn;let s;if(n!=="undirected"){if(t!=="out"){if(s=Kt(r,null,e,e.in,a),r&&s)return s;i.wrap(e.in)}if(t!=="in"){if(s=Kt(r,i,e,e.out,a),r&&s)return s;i.wrap(e.out)}}if(n!=="directed"&&(s=Kt(r,i,e,e.undirected,a),r&&s))return s}function Dl(r,n,t){if(r!=="mixed"){if(r==="undirected")return Object.keys(t.undirected);if(typeof n=="string")return Object.keys(t[n])}const e=[];return Yr(!1,r,n,t,function(a){e.push(a)}),e}function Zt(r,n,t){const e=Object.keys(t),a=e.length;let i=0;return{[Symbol.iterator](){return this},next(){let s=null;do{if(i>=a)return r&&r.wrap(t),{done:!0};const o=t[e[i++]],l=o.source,u=o.target;if(s=l===n?u:l,r&&r.has(s.key)){s=null;continue}}while(s===null);return{done:!1,value:{neighbor:s.key,attributes:s.attributes}}}}}function Cl(r,n,t){if(r!=="mixed"){if(r==="undirected")return Zt(null,t,t.undirected);if(typeof n=="string")return Zt(null,t,t[n])}let e=Ot();const a=new jn;return r!=="undirected"&&(n!=="out"&&(e=lt(e,Zt(a,t,t.in))),n!=="in"&&(e=lt(e,Zt(a,t,t.out)))),r!=="directed"&&(e=lt(e,Zt(a,t,t.undirected))),e}function kl(r,n){const{name:t,type:e,direction:a}=n;r.prototype[t]=function(i){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return[];i=""+i;const s=this._nodes.get(i);if(typeof s>"u")throw new X(`Graph.${t}: could not find the "${i}" node in the graph.`);return Dl(e==="mixed"?this.type:e,a,s)}}function Ll(r,n){const{name:t,type:e,direction:a}=n,i="forEach"+t[0].toUpperCase()+t.slice(1,-1);r.prototype[i]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new X(`Graph.${i}: could not find the "${u}" node in the graph.`);Yr(!1,e==="mixed"?this.type:e,a,c,d)};const s="map"+t[0].toUpperCase()+t.slice(1);r.prototype[s]=function(u,d){const c=[];return this[i](u,(h,f)=>{c.push(d(h,f))}),c};const o="filter"+t[0].toUpperCase()+t.slice(1);r.prototype[o]=function(u,d){const c=[];return this[i](u,(h,f)=>{d(h,f)&&c.push(h)}),c};const l="reduce"+t[0].toUpperCase()+t.slice(1);r.prototype[l]=function(u,d,c){if(arguments.length<3)throw new Z(`Graph.${l}: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.`);let h=c;return this[i](u,(f,p)=>{h=d(h,f,p)}),h}}function Pl(r,n){const{name:t,type:e,direction:a}=n,i=t[0].toUpperCase()+t.slice(1,-1),s="find"+i;r.prototype[s]=function(u,d){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return;u=""+u;const c=this._nodes.get(u);if(typeof c>"u")throw new X(`Graph.${s}: could not find the "${u}" node in the graph.`);return Yr(!0,e==="mixed"?this.type:e,a,c,d)};const o="some"+i;r.prototype[o]=function(u,d){return!!this[s](u,d)};const l="every"+i;r.prototype[l]=function(u,d){return!this[s](u,(h,f)=>!d(h,f))}}function Il(r,n){const{name:t,type:e,direction:a}=n,i=t.slice(0,-1)+"Entries";r.prototype[i]=function(s){if(e!=="mixed"&&this.type!=="mixed"&&e!==this.type)return Ot();s=""+s;const o=this._nodes.get(s);if(typeof o>"u")throw new X(`Graph.${i}: could not find the "${s}" node in the graph.`);return Cl(e==="mixed"?this.type:e,a,o)}}function Fl(r){Rl.forEach(n=>{kl(r,n),Ll(r,n),Pl(r,n),Il(r,n)})}function bn(r,n,t,e,a){const i=e._nodes.values(),s=e.type;let o,l,u,d,c,h;for(;o=i.next(),o.done!==!0;){let f=!1;if(l=o.value,s!=="undirected"){d=l.out;for(u in d){c=d[u];do h=c.target,f=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}if(s!=="directed"){d=l.undirected;for(u in d)if(!(n&&l.key>u)){c=d[u];do h=c.target,h.key!==u&&(h=c.source),f=!0,a(l.key,h.key,l.attributes,h.attributes,c.key,c.attributes,c.undirected),c=c.next;while(c)}}t&&!f&&a(l.key,null,l.attributes,null,null,null,null)}}function Nl(r,n){const t={key:r};return Qi(n.attributes)||(t.attributes=Ge({},n.attributes)),t}function Gl(r,n,t){const e={key:n,source:t.source.key,target:t.target.key};return Qi(t.attributes)||(e.attributes=Ge({},t.attributes)),r==="mixed"&&t.undirected&&(e.undirected=!0),e}function zl(r){if(!Be(r))throw new Z('Graph.import: invalid serialized node. A serialized node should be a plain object with at least a "key" property.');if(!("key"in r))throw new Z("Graph.import: serialized node is missing its key.");if("attributes"in r&&(!Be(r.attributes)||r.attributes===null))throw new Z("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.")}function Ml(r){if(!Be(r))throw new Z('Graph.import: invalid serialized edge. A serialized edge should be a plain object with at least a "source" & "target" property.');if(!("source"in r))throw new Z("Graph.import: serialized edge is missing its source.");if(!("target"in r))throw new Z("Graph.import: serialized edge is missing its target.");if("attributes"in r&&(!Be(r.attributes)||r.attributes===null))throw new Z("Graph.import: invalid attributes. Attributes should be a plain object, null or omitted.");if("undirected"in r&&typeof r.undirected!="boolean")throw new Z("Graph.import: invalid undirectedness information. Undirected should be boolean or omitted.")}const Wl=Os(),Bl=new Set(["directed","undirected","mixed"]),wa=new Set(["domain","_events","_eventsCount","_maxListeners"]),Ol=[{name:r=>`${r}Edge`,generateKey:!0},{name:r=>`${r}DirectedEdge`,generateKey:!0,type:"directed"},{name:r=>`${r}UndirectedEdge`,generateKey:!0,type:"undirected"},{name:r=>`${r}EdgeWithKey`},{name:r=>`${r}DirectedEdgeWithKey`,type:"directed"},{name:r=>`${r}UndirectedEdgeWithKey`,type:"undirected"}],Ul={allowSelfLoops:!0,multi:!1,type:"mixed"};function jl(r,n,t){if(t&&!Be(t))throw new Z(`Graph.addNode: invalid attributes. Expecting an object but got "${t}"`);if(n=""+n,t=t||{},r._nodes.has(n))throw new de(`Graph.addNode: the "${n}" node already exist in the graph.`);const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function Aa(r,n,t){const e=new r.NodeDataClass(n,t);return r._nodes.set(n,e),r.emit("nodeAdded",{key:n,attributes:t}),e}function oo(r,n,t,e,a,i,s,o){if(!e&&r.type==="undirected")throw new de(`Graph.${n}: you cannot add a directed edge to an undirected graph. Use the #.addEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new de(`Graph.${n}: you cannot add an undirected edge to a directed graph. Use the #.addEdge or #.addDirectedEdge instead.`);if(o&&!Be(o))throw new Z(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`);if(i=""+i,s=""+s,o=o||{},!r.allowSelfLoops&&i===s)throw new de(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);const l=r._nodes.get(i),u=r._nodes.get(s);if(!l)throw new X(`Graph.${n}: source node "${i}" not found.`);if(!u)throw new X(`Graph.${n}: target node "${s}" not found.`);const d={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new de(`Graph.${n}: the "${a}" edge already exists in the graph.`);if(!r.multi&&(e?typeof l.undirected[s]<"u":typeof l.out[s]<"u"))throw new de(`Graph.${n}: an edge linking "${i}" to "${s}" already exists. If you really want to add multiple edges linking those nodes, you should create a multi graph by using the 'multi' option.`);const c=new Ut(e,a,l,u,o);r._edges.set(a,c);const h=i===s;return e?(l.undirectedDegree++,u.undirectedDegree++,h&&(l.undirectedLoops++,r._undirectedSelfLoopCount++)):(l.outDegree++,u.inDegree++,h&&(l.directedLoops++,r._directedSelfLoopCount++)),r.multi?c.attachMulti():c.attach(),e?r._undirectedSize++:r._directedSize++,d.key=a,r.emit("edgeAdded",d),a}function Hl(r,n,t,e,a,i,s,o,l){if(!e&&r.type==="undirected")throw new de(`Graph.${n}: you cannot merge/update a directed edge to an undirected graph. Use the #.mergeEdge/#.updateEdge or #.addUndirectedEdge instead.`);if(e&&r.type==="directed")throw new de(`Graph.${n}: you cannot merge/update an undirected edge to a directed graph. Use the #.mergeEdge/#.updateEdge or #.addDirectedEdge instead.`);if(o){if(l){if(typeof o!="function")throw new Z(`Graph.${n}: invalid updater function. Expecting a function but got "${o}"`)}else if(!Be(o))throw new Z(`Graph.${n}: invalid attributes. Expecting an object but got "${o}"`)}i=""+i,s=""+s;let u;if(l&&(u=o,o=void 0),!r.allowSelfLoops&&i===s)throw new de(`Graph.${n}: source & target are the same ("${i}"), thus creating a loop explicitly forbidden by this graph 'allowSelfLoops' option set to false.`);let d=r._nodes.get(i),c=r._nodes.get(s),h,f;if(!t&&(h=r._edges.get(a),h)){if((h.source.key!==i||h.target.key!==s)&&(!e||h.source.key!==s||h.target.key!==i))throw new de(`Graph.${n}: inconsistency detected when attempting to merge the "${a}" edge with "${i}" source & "${s}" target vs. ("${h.source.key}", "${h.target.key}").`);f=h}if(!f&&!r.multi&&d&&(f=e?d.undirected[s]:d.out[s]),f){const b=[f.key,!1,!1,!1];if(l?!u:!o)return b;if(l){const y=f.attributes;f.attributes=u(y),r.emit("edgeAttributesUpdated",{type:"replace",key:f.key,attributes:f.attributes})}else Ge(f.attributes,o),r.emit("edgeAttributesUpdated",{type:"merge",key:f.key,attributes:f.attributes,data:o});return b}o=o||{},l&&u&&(o=u(o));const p={key:null,undirected:e,source:i,target:s,attributes:o};if(t)a=r._edgeKeyGenerator();else if(a=""+a,r._edges.has(a))throw new de(`Graph.${n}: the "${a}" edge already exists in the graph.`);let _=!1,m=!1;d||(d=Aa(r,i,{}),_=!0,i===s&&(c=d,m=!0)),c||(c=Aa(r,s,{}),m=!0),h=new Ut(e,a,d,c,o),r._edges.set(a,h);const g=i===s;return e?(d.undirectedDegree++,c.undirectedDegree++,g&&(d.undirectedLoops++,r._undirectedSelfLoopCount++)):(d.outDegree++,c.inDegree++,g&&(d.directedLoops++,r._directedSelfLoopCount++)),r.multi?h.attachMulti():h.attach(),e?r._undirectedSize++:r._directedSize++,p.key=a,r.emit("edgeAdded",p),[a,!0,_,m]}function Dt(r,n){r._edges.delete(n.key);const{source:t,target:e,attributes:a}=n,i=n.undirected,s=t===e;i?(t.undirectedDegree--,e.undirectedDegree--,s&&(t.undirectedLoops--,r._undirectedSelfLoopCount--)):(t.outDegree--,e.inDegree--,s&&(t.directedLoops--,r._directedSelfLoopCount--)),r.multi?n.detachMulti():n.detach(),i?r._undirectedSize--:r._directedSize--,r.emit("edgeDropped",{key:n.key,attributes:a,source:t.key,target:e.key,undirected:i})}class Ae extends $r.EventEmitter{constructor(n){if(super(),n=Ge({},Ul,n),typeof n.multi!="boolean")throw new Z(`Graph.constructor: invalid 'multi' option. Expecting a boolean but got "${n.multi}".`);if(!Bl.has(n.type))throw new Z(`Graph.constructor: invalid 'type' option. Should be one of "mixed", "directed" or "undirected" but got "${n.type}".`);if(typeof n.allowSelfLoops!="boolean")throw new Z(`Graph.constructor: invalid 'allowSelfLoops' option. Expecting a boolean but got "${n.allowSelfLoops}".`);const t=n.type==="mixed"?Ji:n.type==="directed"?eo:to;Xe(this,"NodeDataClass",t);const e="geid_"+Wl()+"_";let a=0;const i=()=>{let s;do s=e+a++;while(this._edges.has(s));return s};Xe(this,"_attributes",{}),Xe(this,"_nodes",new Map),Xe(this,"_edges",new Map),Xe(this,"_directedSize",0),Xe(this,"_undirectedSize",0),Xe(this,"_directedSelfLoopCount",0),Xe(this,"_undirectedSelfLoopCount",0),Xe(this,"_edgeKeyGenerator",i),Xe(this,"_options",n),wa.forEach(s=>Xe(this,s,this[s])),Je(this,"order",()=>this._nodes.size),Je(this,"size",()=>this._edges.size),Je(this,"directedSize",()=>this._directedSize),Je(this,"undirectedSize",()=>this._undirectedSize),Je(this,"selfLoopCount",()=>this._directedSelfLoopCount+this._undirectedSelfLoopCount),Je(this,"directedSelfLoopCount",()=>this._directedSelfLoopCount),Je(this,"undirectedSelfLoopCount",()=>this._undirectedSelfLoopCount),Je(this,"multi",this._options.multi),Je(this,"type",this._options.type),Je(this,"allowSelfLoops",this._options.allowSelfLoops),Je(this,"implementation",()=>"graphology")}_resetInstanceCounters(){this._directedSize=0,this._undirectedSize=0,this._directedSelfLoopCount=0,this._undirectedSelfLoopCount=0}hasNode(n){return this._nodes.has(""+n)}hasDirectedEdge(n,t){if(this.type==="undirected")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&!a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.out.hasOwnProperty(t):!1}throw new Z(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasUndirectedEdge(n,t){if(this.type==="directed")return!1;if(arguments.length===1){const e=""+n,a=this._edges.get(e);return!!a&&a.undirected}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?e.undirected.hasOwnProperty(t):!1}throw new Z(`Graph.hasDirectedEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}hasEdge(n,t){if(arguments.length===1){const e=""+n;return this._edges.has(e)}else if(arguments.length===2){n=""+n,t=""+t;const e=this._nodes.get(n);return e?typeof e.out<"u"&&e.out.hasOwnProperty(t)||typeof e.undirected<"u"&&e.undirected.hasOwnProperty(t):!1}throw new Z(`Graph.hasEdge: invalid arity (${arguments.length}, instead of 1 or 2). You can either ask for an edge id or for the existence of an edge between a source & a target.`)}directedEdge(n,t){if(this.type==="undirected")return;if(n=""+n,t=""+t,this.multi)throw new de("Graph.directedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.directedEdges instead.");const e=this._nodes.get(n);if(!e)throw new X(`Graph.directedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new X(`Graph.directedEdge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||void 0;if(a)return a.key}undirectedEdge(n,t){if(this.type==="directed")return;if(n=""+n,t=""+t,this.multi)throw new de("Graph.undirectedEdge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.undirectedEdges instead.");const e=this._nodes.get(n);if(!e)throw new X(`Graph.undirectedEdge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new X(`Graph.undirectedEdge: could not find the "${t}" target node in the graph.`);const a=e.undirected&&e.undirected[t]||void 0;if(a)return a.key}edge(n,t){if(this.multi)throw new de("Graph.edge: this method is irrelevant with multigraphs since there might be multiple edges between source & target. See #.edges instead.");n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.edge: could not find the "${n}" source node in the graph.`);if(!this._nodes.has(t))throw new X(`Graph.edge: could not find the "${t}" target node in the graph.`);const a=e.out&&e.out[t]||e.undirected&&e.undirected[t]||void 0;if(a)return a.key}areDirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areDirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in||t in e.out}areOutNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areOutNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.out}areInNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areInNeighbors: could not find the "${n}" node in the graph.`);return this.type==="undirected"?!1:t in e.in}areUndirectedNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areUndirectedNeighbors: could not find the "${n}" node in the graph.`);return this.type==="directed"?!1:t in e.undirected}areNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&(t in e.in||t in e.out)||this.type!=="directed"&&t in e.undirected}areInboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areInboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.in||this.type!=="directed"&&t in e.undirected}areOutboundNeighbors(n,t){n=""+n,t=""+t;const e=this._nodes.get(n);if(!e)throw new X(`Graph.areOutboundNeighbors: could not find the "${n}" node in the graph.`);return this.type!=="undirected"&&t in e.out||this.type!=="directed"&&t in e.undirected}inDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.inDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree}outDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.outDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree}directedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.directedDegree: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree}undirectedDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.undirectedDegree: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree}inboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.inboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree),e}outboundDegree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.outboundDegree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.outDegree),e}degree(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.degree: could not find the "${n}" node in the graph.`);let e=0;return this.type!=="directed"&&(e+=t.undirectedDegree),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree),e}inDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.inDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree-t.directedLoops}outDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.outDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.outDegree-t.directedLoops}directedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.directedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="undirected"?0:t.inDegree+t.outDegree-t.directedLoops*2}undirectedDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.undirectedDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);return this.type==="directed"?0:t.undirectedDegree-t.undirectedLoops*2}inboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.inboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree,a+=t.directedLoops),e-a}outboundDegreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.outboundDegreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.outDegree,a+=t.directedLoops),e-a}degreeWithoutSelfLoops(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.degreeWithoutSelfLoops: could not find the "${n}" node in the graph.`);let e=0,a=0;return this.type!=="directed"&&(e+=t.undirectedDegree,a+=t.undirectedLoops*2),this.type!=="undirected"&&(e+=t.inDegree+t.outDegree,a+=t.directedLoops*2),e-a}source(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.source: could not find the "${n}" edge in the graph.`);return t.source.key}target(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.target: could not find the "${n}" edge in the graph.`);return t.target.key}extremities(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.extremities: could not find the "${n}" edge in the graph.`);return[t.source.key,t.target.key]}opposite(n,t){n=""+n,t=""+t;const e=this._edges.get(t);if(!e)throw new X(`Graph.opposite: could not find the "${t}" edge in the graph.`);const a=e.source.key,i=e.target.key;if(n===a)return i;if(n===i)return a;throw new X(`Graph.opposite: the "${n}" node is not attached to the "${t}" edge (${a}, ${i}).`)}hasExtremity(n,t){n=""+n,t=""+t;const e=this._edges.get(n);if(!e)throw new X(`Graph.hasExtremity: could not find the "${n}" edge in the graph.`);return e.source.key===t||e.target.key===t}isUndirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.isUndirected: could not find the "${n}" edge in the graph.`);return t.undirected}isDirected(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.isDirected: could not find the "${n}" edge in the graph.`);return!t.undirected}isSelfLoop(n){n=""+n;const t=this._edges.get(n);if(!t)throw new X(`Graph.isSelfLoop: could not find the "${n}" edge in the graph.`);return t.source===t.target}addNode(n,t){return jl(this,n,t).key}mergeNode(n,t){if(t&&!Be(t))throw new Z(`Graph.mergeNode: invalid attributes. Expecting an object but got "${t}"`);n=""+n,t=t||{};let e=this._nodes.get(n);return e?(t&&(Ge(e.attributes,t),this.emit("nodeAttributesUpdated",{type:"merge",key:n,attributes:e.attributes,data:t})),[n,!1]):(e=new this.NodeDataClass(n,t),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:t}),[n,!0])}updateNode(n,t){if(t&&typeof t!="function")throw new Z(`Graph.updateNode: invalid updater function. Expecting a function but got "${t}"`);n=""+n;let e=this._nodes.get(n);if(e){if(t){const i=e.attributes;e.attributes=t(i),this.emit("nodeAttributesUpdated",{type:"replace",key:n,attributes:e.attributes})}return[n,!1]}const a=t?t({}):{};return e=new this.NodeDataClass(n,a),this._nodes.set(n,e),this.emit("nodeAdded",{key:n,attributes:a}),[n,!0]}dropNode(n){n=""+n;const t=this._nodes.get(n);if(!t)throw new X(`Graph.dropNode: could not find the "${n}" node in the graph.`);let e;if(this.type!=="undirected"){for(const a in t.out){e=t.out[a];do Dt(this,e),e=e.next;while(e)}for(const a in t.in){e=t.in[a];do Dt(this,e),e=e.next;while(e)}}if(this.type!=="directed")for(const a in t.undirected){e=t.undirected[a];do Dt(this,e),e=e.next;while(e)}this._nodes.delete(n),this.emit("nodeDropped",{key:n,attributes:t.attributes})}dropEdge(n){let t;if(arguments.length>1){const e=""+arguments[0],a=""+arguments[1];if(t=Ke(this,e,a,this.type),!t)throw new X(`Graph.dropEdge: could not find the "${e}" -> "${a}" edge in the graph.`)}else if(n=""+n,t=this._edges.get(n),!t)throw new X(`Graph.dropEdge: could not find the "${n}" edge in the graph.`);return Dt(this,t),this}dropDirectedEdge(n,t){if(arguments.length<2)throw new de("Graph.dropDirectedEdge: it does not make sense to try and drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new de("Graph.dropDirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");n=""+n,t=""+t;const e=Ke(this,n,t,"directed");if(!e)throw new X(`Graph.dropDirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Dt(this,e),this}dropUndirectedEdge(n,t){if(arguments.length<2)throw new de("Graph.dropUndirectedEdge: it does not make sense to drop a directed edge by key. What if the edge with this key is undirected? Use #.dropEdge for this purpose instead.");if(this.multi)throw new de("Graph.dropUndirectedEdge: cannot use a {source,target} combo when dropping an edge in a MultiGraph since we cannot infer the one you want to delete as there could be multiple ones.");const e=Ke(this,n,t,"undirected");if(!e)throw new X(`Graph.dropUndirectedEdge: could not find a "${n}" -> "${t}" edge in the graph.`);return Dt(this,e),this}clear(){this._edges.clear(),this._nodes.clear(),this._resetInstanceCounters(),this.emit("cleared")}clearEdges(){const n=this._nodes.values();let t;for(;t=n.next(),t.done!==!0;)t.value.clear();this._edges.clear(),this._resetInstanceCounters(),this.emit("edgesCleared")}getAttribute(n){return this._attributes[n]}getAttributes(){return this._attributes}hasAttribute(n){return this._attributes.hasOwnProperty(n)}setAttribute(n,t){return this._attributes[n]=t,this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}updateAttribute(n,t){if(typeof t!="function")throw new Z("Graph.updateAttribute: updater should be a function.");const e=this._attributes[n];return this._attributes[n]=t(e),this.emit("attributesUpdated",{type:"set",attributes:this._attributes,name:n}),this}removeAttribute(n){return delete this._attributes[n],this.emit("attributesUpdated",{type:"remove",attributes:this._attributes,name:n}),this}replaceAttributes(n){if(!Be(n))throw new Z("Graph.replaceAttributes: provided attributes are not a plain object.");return this._attributes=n,this.emit("attributesUpdated",{type:"replace",attributes:this._attributes}),this}mergeAttributes(n){if(!Be(n))throw new Z("Graph.mergeAttributes: provided attributes are not a plain object.");return Ge(this._attributes,n),this.emit("attributesUpdated",{type:"merge",attributes:this._attributes,data:n}),this}updateAttributes(n){if(typeof n!="function")throw new Z("Graph.updateAttributes: provided updater is not a function.");return this._attributes=n(this._attributes),this.emit("attributesUpdated",{type:"update",attributes:this._attributes}),this}updateEachNodeAttributes(n,t){if(typeof n!="function")throw new Z("Graph.updateEachNodeAttributes: expecting an updater function.");if(t&&!Ea(t))throw new Z("Graph.updateEachNodeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._nodes.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,i.attributes=n(i.key,i.attributes);this.emit("eachNodeAttributesUpdated",{hints:t||null})}updateEachEdgeAttributes(n,t){if(typeof n!="function")throw new Z("Graph.updateEachEdgeAttributes: expecting an updater function.");if(t&&!Ea(t))throw new Z("Graph.updateEachEdgeAttributes: invalid hints. Expecting an object having the following shape: {attributes?: [string]}");const e=this._edges.values();let a,i,s,o;for(;a=e.next(),a.done!==!0;)i=a.value,s=i.source,o=i.target,i.attributes=n(i.key,i.attributes,s.key,o.key,s.attributes,o.attributes,i.undirected);this.emit("eachEdgeAttributesUpdated",{hints:t||null})}forEachAdjacencyEntry(n){if(typeof n!="function")throw new Z("Graph.forEachAdjacencyEntry: expecting a callback.");bn(!1,!1,!1,this,n)}forEachAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new Z("Graph.forEachAdjacencyEntryWithOrphans: expecting a callback.");bn(!1,!1,!0,this,n)}forEachAssymetricAdjacencyEntry(n){if(typeof n!="function")throw new Z("Graph.forEachAssymetricAdjacencyEntry: expecting a callback.");bn(!1,!0,!1,this,n)}forEachAssymetricAdjacencyEntryWithOrphans(n){if(typeof n!="function")throw new Z("Graph.forEachAssymetricAdjacencyEntryWithOrphans: expecting a callback.");bn(!1,!0,!0,this,n)}nodes(){return Array.from(this._nodes.keys())}forEachNode(n){if(typeof n!="function")throw new Z("Graph.forEachNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)}findNode(n){if(typeof n!="function")throw new Z("Graph.findNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return a.key}mapNodes(n){if(typeof n!="function")throw new Z("Graph.mapNode: expecting a callback.");const t=this._nodes.values();let e,a;const i=new Array(this.order);let s=0;for(;e=t.next(),e.done!==!0;)a=e.value,i[s++]=n(a.key,a.attributes);return i}someNode(n){if(typeof n!="function")throw new Z("Graph.someNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,n(a.key,a.attributes))return!0;return!1}everyNode(n){if(typeof n!="function")throw new Z("Graph.everyNode: expecting a callback.");const t=this._nodes.values();let e,a;for(;e=t.next(),e.done!==!0;)if(a=e.value,!n(a.key,a.attributes))return!1;return!0}filterNodes(n){if(typeof n!="function")throw new Z("Graph.filterNodes: expecting a callback.");const t=this._nodes.values();let e,a;const i=[];for(;e=t.next(),e.done!==!0;)a=e.value,n(a.key,a.attributes)&&i.push(a.key);return i}reduceNodes(n,t){if(typeof n!="function")throw new Z("Graph.reduceNodes: expecting a callback.");if(arguments.length<2)throw new Z("Graph.reduceNodes: missing initial value. You must provide it because the callback takes more than one argument and we cannot infer the initial value from the first iteration, as you could with a simple array.");let e=t;const a=this._nodes.values();let i,s;for(;i=a.next(),i.done!==!0;)s=i.value,e=n(e,s.key,s.attributes);return e}nodeEntries(){const n=this._nodes.values();return{[Symbol.iterator](){return this},next(){const t=n.next();if(t.done)return t;const e=t.value;return{value:{node:e.key,attributes:e.attributes},done:!1}}}}export(){const n=new Array(this._nodes.size);let t=0;this._nodes.forEach((a,i)=>{n[t++]=Nl(i,a)});const e=new Array(this._edges.size);return t=0,this._edges.forEach((a,i)=>{e[t++]=Gl(this.type,i,a)}),{options:{type:this.type,multi:this.multi,allowSelfLoops:this.allowSelfLoops},attributes:this.getAttributes(),nodes:n,edges:e}}import(n,t=!1){if(n instanceof Ae)return n.forEachNode((l,u)=>{t?this.mergeNode(l,u):this.addNode(l,u)}),n.forEachEdge((l,u,d,c,h,f,p)=>{t?p?this.mergeUndirectedEdgeWithKey(l,d,c,u):this.mergeDirectedEdgeWithKey(l,d,c,u):p?this.addUndirectedEdgeWithKey(l,d,c,u):this.addDirectedEdgeWithKey(l,d,c,u)}),this;if(!Be(n))throw new Z("Graph.import: invalid argument. Expecting a serialized graph or, alternatively, a Graph instance.");if(n.attributes){if(!Be(n.attributes))throw new Z("Graph.import: invalid attributes. Expecting a plain object.");t?this.mergeAttributes(n.attributes):this.replaceAttributes(n.attributes)}let e,a,i,s,o;if(n.nodes){if(i=n.nodes,!Array.isArray(i))throw new Z("Graph.import: invalid nodes. Expecting an array.");for(e=0,a=i.length;e<a;e++){s=i[e],zl(s);const{key:l,attributes:u}=s;t?this.mergeNode(l,u):this.addNode(l,u)}}if(n.edges){let l=!1;if(this.type==="undirected"&&(l=!0),i=n.edges,!Array.isArray(i))throw new Z("Graph.import: invalid edges. Expecting an array.");for(e=0,a=i.length;e<a;e++){o=i[e],Ml(o);const{source:u,target:d,attributes:c,undirected:h=l}=o;let f;"key"in o?(f=t?h?this.mergeUndirectedEdgeWithKey:this.mergeDirectedEdgeWithKey:h?this.addUndirectedEdgeWithKey:this.addDirectedEdgeWithKey,f.call(this,o.key,u,d,c)):(f=t?h?this.mergeUndirectedEdge:this.mergeDirectedEdge:h?this.addUndirectedEdge:this.addDirectedEdge,f.call(this,u,d,c))}}return this}nullCopy(n){const t=new Ae(Ge({},this._options,n));return t.replaceAttributes(Ge({},this.getAttributes())),t}emptyCopy(n){const t=this.nullCopy(n);return this._nodes.forEach((e,a)=>{const i=Ge({},e.attributes);e=new t.NodeDataClass(a,i),t._nodes.set(a,e)}),t}copy(n){if(n=n||{},typeof n.type=="string"&&n.type!==this.type&&n.type!=="mixed")throw new de(`Graph.copy: cannot create an incompatible copy from "${this.type}" type to "${n.type}" because this would mean losing information about the current graph.`);if(typeof n.multi=="boolean"&&n.multi!==this.multi&&n.multi!==!0)throw new de("Graph.copy: cannot create an incompatible copy by downgrading a multi graph to a simple one because this would mean losing information about the current graph.");if(typeof n.allowSelfLoops=="boolean"&&n.allowSelfLoops!==this.allowSelfLoops&&n.allowSelfLoops!==!0)throw new de("Graph.copy: cannot create an incompatible copy from a graph allowing self loops to one that does not because this would mean losing information about the current graph.");const t=this.emptyCopy(n),e=this._edges.values();let a,i;for(;a=e.next(),a.done!==!0;)i=a.value,oo(t,"copy",!1,i.undirected,i.key,i.source.key,i.target.key,Ge({},i.attributes));return t}toJSON(){return this.export()}toString(){return"[object Graph]"}inspect(){const n={};this._nodes.forEach((i,s)=>{n[s]=i.attributes});const t={},e={};this._edges.forEach((i,s)=>{const o=i.undirected?"--":"->";let l="",u=i.source.key,d=i.target.key,c;i.undirected&&u>d&&(c=u,u=d,d=c);const h=`(${u})${o}(${d})`;s.startsWith("geid_")?this.multi&&(typeof e[h]>"u"?e[h]=0:e[h]++,l+=`${e[h]}. `):l+=`[${s}]: `,l+=h,t[l]=i.attributes});const a={};for(const i in this)this.hasOwnProperty(i)&&!wa.has(i)&&typeof this[i]!="function"&&typeof i!="symbol"&&(a[i]=this[i]);return a.attributes=this._attributes,a.nodes=n,a.edges=t,Xe(a,"constructor",this.constructor),a}}typeof Symbol<"u"&&(Ae.prototype[Symbol.for("nodejs.util.inspect.custom")]=Ae.prototype.inspect);Ol.forEach(r=>{["add","merge","update"].forEach(n=>{const t=r.name(n),e=n==="add"?oo:Hl;r.generateKey?Ae.prototype[t]=function(a,i,s){return e(this,t,!0,(r.type||this.type)==="undirected",null,a,i,s,n==="update")}:Ae.prototype[t]=function(a,i,s,o){return e(this,t,!1,(r.type||this.type)==="undirected",a,i,s,o,n==="update")}})});Js(Ae);dl(Ae);Al(Ae);Fl(Ae);class so extends Ae{constructor(n){const t=Ge({type:"directed"},n);if("multi"in t&&t.multi!==!1)throw new Z("DirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="directed")throw new Z('DirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class lo extends Ae{constructor(n){const t=Ge({type:"undirected"},n);if("multi"in t&&t.multi!==!1)throw new Z("UndirectedGraph.from: inconsistent indication that the graph should be multi in given options!");if(t.type!=="undirected")throw new Z('UndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class uo extends Ae{constructor(n){const t=Ge({multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Z("MultiGraph.from: inconsistent indication that the graph should be simple in given options!");super(t)}}class co extends Ae{constructor(n){const t=Ge({type:"directed",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Z("MultiDirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="directed")throw new Z('MultiDirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}class ho extends Ae{constructor(n){const t=Ge({type:"undirected",multi:!0},n);if("multi"in t&&t.multi!==!0)throw new Z("MultiUndirectedGraph.from: inconsistent indication that the graph should be simple in given options!");if(t.type!=="undirected")throw new Z('MultiUndirectedGraph.from: inconsistent "'+t.type+'" type in given options!');super(t)}}function jt(r){r.from=function(n,t){const e=Ge({},n.options,t),a=new r(e);return a.import(n),a}}jt(Ae);jt(so);jt(lo);jt(uo);jt(co);jt(ho);Ae.Graph=Ae;Ae.DirectedGraph=so;Ae.UndirectedGraph=lo;Ae.MultiGraph=uo;Ae.MultiDirectedGraph=co;Ae.MultiUndirectedGraph=ho;Ae.InvalidArgumentsGraphError=Z;Ae.NotFoundGraphError=X;Ae.UsageGraphError=de;var rr,Ra;function fo(){if(Ra)return rr;Ra=1;function r(t){return!t||typeof t!="object"||typeof t=="function"||Array.isArray(t)||t instanceof Set||t instanceof Map||t instanceof RegExp||t instanceof Date}function n(t,e){t=t||{};var a={};for(var i in e){var s=t[i],o=e[i];if(!r(o)){a[i]=n(s,o);continue}s===void 0?a[i]=o:a[i]=s}return a}return rr=n,rr}var ar,Da;function Hn(){return Da||(Da=1,ar=function(n){return n!==null&&typeof n=="object"&&typeof n.addUndirectedEdgeWithKey=="function"&&typeof n.dropNode=="function"&&typeof n.multi=="boolean"}),ar}var ir,Ca;function $l(){if(Ca)return ir;Ca=1;var r=Hn();return ir=function(t){if(!r(t))throw new Error("graphology-utils/infer-type: expecting a valid graphology instance.");var e=t.type;return e!=="mixed"?e:t.directedSize===0&&t.undirectedSize===0||t.directedSize>0&&t.undirectedSize>0?"mixed":t.directedSize>0?"directed":"undirected"},ir}var or,ka;function go(){if(ka)return or;ka=1;function r(n){if(typeof n!="function")throw new Error("obliterator/iterator: expecting a function!");this.next=n}return typeof Symbol<"u"&&(r.prototype[Symbol.iterator]=function(){return this}),r.of=function(){var n=arguments,t=n.length,e=0;return new r(function(){return e>=t?{done:!0}:{done:!1,value:n[e++]}})},r.empty=function(){var n=new r(function(){return{done:!0}});return n},r.fromSequence=function(n){var t=0,e=n.length;return new r(function(){return t>=e?{done:!0}:{done:!1,value:n[t++]}})},r.is=function(n){return n instanceof r?!0:typeof n=="object"&&n!==null&&typeof n.next=="function"},or=r,or}var sr={},La;function Kr(){return La||(La=1,(function(r){var n=Math.pow(2,8)-1,t=Math.pow(2,16)-1,e=Math.pow(2,32)-1,a=Math.pow(2,7)-1,i=Math.pow(2,15)-1,s=Math.pow(2,31)-1;r.getPointerArray=function(l){var u=l-1;if(u<=n)return Uint8Array;if(u<=t)return Uint16Array;if(u<=e)return Uint32Array;throw new Error("mnemonist: Pointer Array of size > 4294967295 is not supported.")},r.getSignedPointerArray=function(l){var u=l-1;return u<=a?Int8Array:u<=i?Int16Array:u<=s?Int32Array:Float64Array},r.getNumberType=function(l){return l===(l|0)?Math.sign(l)===-1?l<=127&&l>=-128?Int8Array:l<=32767&&l>=-32768?Int16Array:Int32Array:l<=255?Uint8Array:l<=65535?Uint16Array:Uint32Array:Float64Array};var o={Uint8Array:1,Int8Array:2,Uint16Array:3,Int16Array:4,Uint32Array:5,Int32Array:6,Float32Array:7,Float64Array:8};r.getMinimalRepresentation=function(l,u){var d=null,c=0,h,f,p,_,m;for(_=0,m=l.length;_<m;_++)p=u?u(l[_]):l[_],f=r.getNumberType(p),h=o[f.name],h>c&&(c=h,d=f);return d},r.isTypedArray=function(l){return typeof ArrayBuffer<"u"&&ArrayBuffer.isView(l)},r.concat=function(){var l=0,u,d,c;for(u=0,c=arguments.length;u<c;u++)l+=arguments[u].length;var h=new arguments[0].constructor(l);for(u=0,d=0;u<c;u++)h.set(arguments[u],d),d+=arguments[u].length;return h},r.indices=function(l){for(var u=r.getPointerArray(l),d=new u(l),c=0;c<l;c++)d[c]=c;return d}})(sr)),sr}var lr,Pa;function Vl(){if(Pa)return lr;Pa=1;var r=go(),n=Kr().getPointerArray;function t(e,a){arguments.length<2&&(a=e,e=Array);var i=n(a);this.size=0,this.length=a,this.dense=new i(a),this.sparse=new i(a),this.vals=new e(a)}return t.prototype.clear=function(){this.size=0},t.prototype.has=function(e){var a=this.sparse[e];return a<this.size&&this.dense[a]===e},t.prototype.get=function(e){var a=this.sparse[e];if(a<this.size&&this.dense[a]===e)return this.vals[a]},t.prototype.set=function(e,a){var i=this.sparse[e];return i<this.size&&this.dense[i]===e?(this.vals[i]=a,this):(this.dense[this.size]=e,this.sparse[e]=this.size,this.vals[this.size]=a,this.size++,this)},t.prototype.delete=function(e){var a=this.sparse[e];return a>=this.size||this.dense[a]!==e?!1:(a=this.dense[this.size-1],this.dense[this.sparse[e]]=a,this.sparse[a]=this.sparse[e],this.size--,!0)},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=0;i<this.size;i++)e.call(a,this.vals[i],this.dense[i])},t.prototype.keys=function(){var e=this.size,a=this.dense,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.values=function(){var e=this.size,a=this.vals,i=0;return new r(function(){if(i<e){var s=a[i];return i++,{value:s}}return{done:!0}})},t.prototype.entries=function(){var e=this.size,a=this.dense,i=this.vals,s=0;return new r(function(){if(s<e){var o=[a[s],i[s]];return s++,{value:o}}return{done:!0}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.entries),t.prototype.inspect=function(){for(var e=new Map,a=0;a<this.size;a++)e.set(this.dense[a],this.vals[a]);return Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.length=this.length,this.vals.constructor!==Array&&(e.type=this.vals.constructor.name),e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),lr=t,lr}var ur,Ia;function ql(){if(Ia)return ur;Ia=1;var r=go(),n=Kr().getPointerArray;function t(e){var a=n(e);this.start=0,this.size=0,this.capacity=e,this.dense=new a(e),this.sparse=new a(e)}return t.prototype.clear=function(){this.start=0,this.size=0},t.prototype.has=function(e){if(this.size===0)return!1;var a=this.sparse[e],i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;return i&&this.dense[a]===e},t.prototype.enqueue=function(e){var a=this.sparse[e];if(this.size!==0){var i=a<this.capacity&&a>=this.start&&a<this.start+this.size||a<(this.start+this.size)%this.capacity;if(i&&this.dense[a]===e)return this}return a=(this.start+this.size)%this.capacity,this.dense[a]=e,this.sparse[e]=a,this.size++,this},t.prototype.dequeue=function(){if(this.size!==0){var e=this.start;this.size--,this.start++,this.start===this.capacity&&(this.start=0);var a=this.dense[e];return this.sparse[a]=this.capacity,a}},t.prototype.forEach=function(e,a){a=arguments.length>1?a:this;for(var i=this.capacity,s=this.size,o=this.start,l=0;l<s;)e.call(a,this.dense[o],l,this),o++,l++,o===i&&(o=0)},t.prototype.values=function(){var e=this.dense,a=this.capacity,i=this.size,s=this.start,o=0;return new r(function(){if(o>=i)return{done:!0};var l=e[s];return s++,o++,s===a&&(s=0),{value:l,done:!1}})},typeof Symbol<"u"&&(t.prototype[Symbol.iterator]=t.prototype.values),t.prototype.inspect=function(){var e=[];return this.forEach(function(a){e.push(a)}),Object.defineProperty(e,"constructor",{value:t,enumerable:!1}),e.capacity=this.capacity,e},typeof Symbol<"u"&&(t.prototype[Symbol.for("nodejs.util.inspect.custom")]=t.prototype.inspect),ur=t,ur}var dr,Fa;function Xl(){if(Fa)return dr;Fa=1;function r(t){return function(e){return typeof e!="number"&&(e=e.length),Math.floor(t()*e)}}var n=r(Math.random);return n.createRandomIndex=r,dr=n,dr}var yn={},Qt={},Na;function vo(){if(Na)return Qt;Na=1;function r(e){return typeof e!="number"||isNaN(e)?1:e}function n(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getNodeAttributes(d))},i.fromEntry=function(u,d){return o(d)}):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createNodeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){return s(e(d,u.getNodeAttributes(d)))},i.fromEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l),i}function t(e,a){var i={},s=function(u){return typeof u>"u"?a:u};typeof a=="function"&&(s=a);var o=function(u){return s(u[e])},l=function(){return s(void 0)};return typeof e=="string"?(i.fromAttributes=o,i.fromGraph=function(u,d){return o(u.getEdgeAttributes(d))},i.fromEntry=function(u,d){return o(d)},i.fromPartialEntry=i.fromEntry,i.fromMinimalEntry=i.fromEntry):typeof e=="function"?(i.fromAttributes=function(){throw new Error("graphology-utils/getters/createEdgeValueGetter: irrelevant usage.")},i.fromGraph=function(u,d){var c=u.extremities(d);return s(e(d,u.getEdgeAttributes(d),c[0],c[1],u.getNodeAttributes(c[0]),u.getNodeAttributes(c[1]),u.isUndirected(d)))},i.fromEntry=function(u,d,c,h,f,p,_){return s(e(u,d,c,h,f,p,_))},i.fromPartialEntry=function(u,d,c,h){return s(e(u,d,c,h))},i.fromMinimalEntry=function(u,d){return s(e(u,d))}):(i.fromAttributes=l,i.fromGraph=l,i.fromEntry=l,i.fromMinimalEntry=l),i}return Qt.createNodeValueGetter=n,Qt.createEdgeValueGetter=t,Qt.createEdgeWeightGetter=function(e){return t(e,r)},Qt}var Ga;function Yl(){if(Ga)return yn;Ga=1;var r=Kr(),n=fo(),t=vo().createEdgeWeightGetter,e=Symbol.for("nodejs.util.inspect.custom"),a={getEdgeWeight:"weight",keepDendrogram:!1,resolution:1};function i(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),f=r.getPointerArray(o.order+1),p=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new f(c),this.weights=new p(c),this.loops=new p(o.order),this.starts=new h(o.order+1),this.belongings=new f(o.order),this.dendrogram=[],this.mapping=null,this.counts=new f(o.order),this.unused=new f(o.order),this.totalWeights=new p(o.order);var _={},m,g=0,b=0,y=this;o.forEachNode(function(v){y.nodes[g]=v,_[v]=g,b+=o.undirectedDegreeWithoutSelfLoops(v),y.starts[g]=b,y.belongings[g]=g,y.counts[g]=1,g++}),o.forEachEdge(function(v,x,T,A,w,R,D){if(m=d(v,x,T,A,w,R,D),T=_[T],A=_[A],y.M+=m,T===A)y.totalWeights[T]+=m*2,y.loops[T]=m*2;else{y.totalWeights[T]+=m,y.totalWeights[A]+=m;var G=--y.starts[T],k=--y.starts[A];y.neighborhood[G]=A,y.neighborhood[k]=T,y.weights[G]=m,y.weights[k]=m}}),this.starts[g]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}i.prototype.isolate=function(o,l){var u=this.belongings[o];if(this.counts[u]===1)return u;var d=this.unused[--this.U],c=this.loops[o];return this.totalWeights[u]-=l+c,this.totalWeights[d]+=l+c,this.belongings[o]=d,this.counts[u]--,this.counts[d]++,d},i.prototype.move=function(o,l,u){var d=this.belongings[o],c=this.loops[o];this.totalWeights[d]-=l+c,this.totalWeights[u]+=l+c,this.belongings[o]=u;var h=this.counts[d]--===1;this.counts[u]++,h&&(this.unused[this.U++]=d)},i.prototype.computeNodeDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},i.prototype.expensiveIsolate=function(o){var l=this.computeNodeDegree(o);return this.isolate(o,l)},i.prototype.expensiveMove=function(o,l){var u=this.computeNodeDegree(o);this.move(o,u,l)},i.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,f,p,_,m,g,b,y,v;for(h=0,p=this.C;h<p;h++)g=this.belongings[h],g in l||(l[g]=d,o[d]={adj:{},totalWeights:this.totalWeights[g],internalWeights:0},d++),this.belongings[h]=l[g];var x,T;if(this.keepDendrogram){for(x=this.dendrogram[this.level],T=new(r.getPointerArray(d))(u),h=0;h<u;h++)T[h]=this.belongings[x[h]];this.dendrogram.push(T)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,p=this.C;h<p;h++)for(g=this.belongings[h],y=o[g],v=y.adj,y.internalWeights+=this.loops[h],f=this.starts[h],_=this.starts[h+1];f<_;f++){if(m=this.neighborhood[f],b=this.belongings[m],g===b){y.internalWeights+=this.weights[f];continue}b in v||(v[b]=0),v[b]+=this.weights[f]}for(this.C=d,m=0,g=0;g<d;g++){y=o[g],v=y.adj,g=+g,this.totalWeights[g]=y.totalWeights,this.loops[g]=y.internalWeights,this.counts[g]=1,this.starts[g]=m,this.belongings[g]=g;for(b in v)this.neighborhood[m]=+b,this.weights[m]=v[b],c++,m++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},i.prototype.modularity=function(){var o,l,u,d,c,h=0,f=this.M*2,p=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],p[o]+=this.loops[u],d=this.starts[u],c=this.starts[u+1];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(p[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=p[u]/f-Math.pow(this.totalWeights[u]/f,2)*this.resolution;return h},i.prototype.delta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-h*l*this.resolution/(2*c*c)},i.prototype.deltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u/c-(h-l)*l*this.resolution/(2*c*c)},i.prototype.fastDelta=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*h*this.resolution/(2*c)},i.prototype.fastDeltaWithOwnCommunity=function(o,l,u,d){var c=this.M,h=this.totalWeights[d];return l+=this.loops[o],u-l*(h-l)*this.resolution/(2*c)},i.prototype.bounds=function(o){return[this.starts[o],this.starts[o+1]]},i.prototype.project=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},i.prototype.collect=function(o){arguments.length<1&&(o=this.level);var l={},u=this.keepDendrogram?this.dendrogram[o]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)l[this.nodes[d]]=u[d];return l},i.prototype.assign=function(o,l){arguments.length<2&&(l=this.level);var u=this.keepDendrogram?this.dendrogram[l]:this.mapping,d,c;for(d=0,c=u.length;d<c;d++)this.graph.setNodeAttribute(this.nodes[d],o,u[d])},i.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:i,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","loops","belongings","totalWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o};function s(o,l){l=n(l,a);var u=l.resolution,d=t(l.getEdgeWeight).fromEntry,c=(o.size-o.selfLoopCount)*2,h=r.getPointerArray(c),f=r.getPointerArray(o.order+1),p=l.getEdgeWeight?Float64Array:r.getPointerArray(o.size*2);this.C=o.order,this.M=0,this.E=c,this.U=0,this.resolution=u,this.level=0,this.graph=o,this.nodes=new Array(o.order),this.keepDendrogram=l.keepDendrogram,this.neighborhood=new f(c),this.weights=new p(c),this.loops=new p(o.order),this.starts=new h(o.order+1),this.offsets=new h(o.order),this.belongings=new f(o.order),this.dendrogram=[],this.counts=new f(o.order),this.unused=new f(o.order),this.totalInWeights=new p(o.order),this.totalOutWeights=new p(o.order);var _={},m,g=0,b=0,y=this;o.forEachNode(function(v){y.nodes[g]=v,_[v]=g,b+=o.outDegreeWithoutSelfLoops(v),y.starts[g]=b,b+=o.inDegreeWithoutSelfLoops(v),y.offsets[g]=b,y.belongings[g]=g,y.counts[g]=1,g++}),o.forEachEdge(function(v,x,T,A,w,R,D){if(m=d(v,x,T,A,w,R,D),T=_[T],A=_[A],y.M+=m,T===A)y.loops[T]+=m,y.totalInWeights[T]+=m,y.totalOutWeights[T]+=m;else{y.totalOutWeights[T]+=m,y.totalInWeights[A]+=m;var G=--y.starts[T],k=--y.offsets[A];y.neighborhood[G]=A,y.neighborhood[k]=T,y.weights[G]=m,y.weights[k]=m}}),this.starts[g]=this.E,this.keepDendrogram?this.dendrogram.push(this.belongings.slice()):this.mapping=this.belongings.slice()}return s.prototype.bounds=i.prototype.bounds,s.prototype.inBounds=function(o){return[this.offsets[o],this.starts[o+1]]},s.prototype.outBounds=function(o){return[this.starts[o],this.offsets[o]]},s.prototype.project=i.prototype.project,s.prototype.projectIn=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.offsets[d],o.starts[d+1])).map(function(c){return o.nodes[c]})}),l},s.prototype.projectOut=function(){var o=this,l={};return o.nodes.slice(0,this.C).forEach(function(u,d){l[u]=Array.from(o.neighborhood.slice(o.starts[d],o.offsets[d])).map(function(c){return o.nodes[c]})}),l},s.prototype.isolate=function(o,l,u){var d=this.belongings[o];if(this.counts[d]===1)return d;var c=this.unused[--this.U],h=this.loops[o];return this.totalInWeights[d]-=l+h,this.totalInWeights[c]+=l+h,this.totalOutWeights[d]-=u+h,this.totalOutWeights[c]+=u+h,this.belongings[o]=c,this.counts[d]--,this.counts[c]++,c},s.prototype.move=function(o,l,u,d){var c=this.belongings[o],h=this.loops[o];this.totalInWeights[c]-=l+h,this.totalInWeights[d]+=l+h,this.totalOutWeights[c]-=u+h,this.totalOutWeights[d]+=u+h,this.belongings[o]=d;var f=this.counts[c]--===1;this.counts[d]++,f&&(this.unused[this.U++]=c)},s.prototype.computeNodeInDegree=function(o){var l,u,d,c=0;for(l=this.offsets[o],u=this.starts[o+1];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.computeNodeOutDegree=function(o){var l,u,d,c=0;for(l=this.starts[o],u=this.offsets[o];l<u;l++)d=this.weights[l],c+=d;return c},s.prototype.expensiveMove=function(o,l){var u=this.computeNodeInDegree(o),d=this.computeNodeOutDegree(o);this.move(o,u,d,l)},s.prototype.zoomOut=function(){var o=new Array(this.C-this.U),l={},u=this.nodes.length,d=0,c=0,h,f,p,_,m,g,b,y,v,x,T,A,w;for(h=0,p=this.C;h<p;h++)g=this.belongings[h],g in l||(l[g]=d,o[d]={inAdj:{},outAdj:{},totalInWeights:this.totalInWeights[g],totalOutWeights:this.totalOutWeights[g],internalWeights:0},d++),this.belongings[h]=l[g];var R,D;if(this.keepDendrogram){for(R=this.dendrogram[this.level],D=new(r.getPointerArray(d))(u),h=0;h<u;h++)D[h]=this.belongings[R[h]];this.dendrogram.push(D)}else for(h=0;h<u;h++)this.mapping[h]=this.belongings[this.mapping[h]];for(h=0,p=this.C;h<p;h++)for(g=this.belongings[h],v=this.offsets[h],y=o[g],A=y.inAdj,w=y.outAdj,y.internalWeights+=this.loops[h],f=this.starts[h],_=this.starts[h+1];f<_;f++){if(m=this.neighborhood[f],b=this.belongings[m],x=f<v,T=x?w:A,g===b){x&&(y.internalWeights+=this.weights[f]);continue}b in T||(T[b]=0),T[b]+=this.weights[f]}for(this.C=d,m=0,g=0;g<d;g++){y=o[g],A=y.inAdj,w=y.outAdj,g=+g,this.totalInWeights[g]=y.totalInWeights,this.totalOutWeights[g]=y.totalOutWeights,this.loops[g]=y.internalWeights,this.counts[g]=1,this.starts[g]=m,this.belongings[g]=g;for(b in w)this.neighborhood[m]=+b,this.weights[m]=w[b],c++,m++;this.offsets[g]=m;for(b in A)this.neighborhood[m]=+b,this.weights[m]=A[b],c++,m++}return this.starts[d]=c,this.E=c,this.U=0,this.level++,l},s.prototype.modularity=function(){var o,l,u,d,c,h=0,f=this.M,p=new Float64Array(this.C);for(u=0;u<this.C;u++)for(o=this.belongings[u],p[o]+=this.loops[u],d=this.starts[u],c=this.offsets[u];d<c;d++)l=this.belongings[this.neighborhood[d]],o===l&&(p[o]+=this.weights[d]);for(u=0;u<this.C;u++)h+=p[u]/f-this.totalInWeights[u]*this.totalOutWeights[u]/Math.pow(f,2)*this.resolution;return h},s.prototype.delta=function(o,l,u,d,c){var h=this.M,f=this.totalInWeights[c],p=this.totalOutWeights[c],_=this.loops[o];return l+=_,u+=_,d/h-(u*f+l*p)*this.resolution/(h*h)},s.prototype.deltaWithOwnCommunity=function(o,l,u,d,c){var h=this.M,f=this.totalInWeights[c],p=this.totalOutWeights[c],_=this.loops[o];return l+=_,u+=_,d/h-(u*(f-l)+l*(p-u))*this.resolution/(h*h)},s.prototype.collect=i.prototype.collect,s.prototype.assign=i.prototype.assign,s.prototype[e]=function(){var o={};Object.defineProperty(o,"constructor",{value:s,enumerable:!1}),o.C=this.C,o.M=this.M,o.E=this.E,o.U=this.U,o.resolution=this.resolution,o.level=this.level,o.nodes=this.nodes,o.starts=this.starts.slice(0,o.C+1);var l=["neighborhood","weights"],u=["counts","offsets","loops","belongings","totalInWeights","totalOutWeights"],d=this;return l.forEach(function(c){o[c]=d[c].slice(0,o.E)}),u.forEach(function(c){o[c]=d[c].slice(0,o.C)}),o.unused=this.unused.slice(0,this.U),this.keepDendrogram?o.dendrogram=this.dendrogram:o.mapping=this.mapping,o},yn.UndirectedLouvainIndex=i,yn.DirectedLouvainIndex=s,yn}var cr,za;function Kl(){if(za)return cr;za=1;var r=fo(),n=Hn(),t=$l(),e=Vl(),a=ql(),i=Xl().createRandomIndex,s=Yl(),o=s.UndirectedLouvainIndex,l=s.DirectedLouvainIndex,u={nodeCommunityAttribute:"community",getEdgeWeight:"weight",fastLocalMoves:!0,randomWalk:!0,resolution:1,rng:Math.random};function d(g,b,y){var v=g.get(b);typeof v>"u"&&(v=0),v+=y,g.set(b,v)}var c=1e-10;function h(g,b,y,v,x){return Math.abs(v-x)<c?g===b?!1:y>g:v>x}function f(g,b,y){var v=new o(b,{getEdgeWeight:y.getEdgeWeight,keepDendrogram:g,resolution:y.resolution}),x=i(y.rng),T=!0,A=!0,w,R,D=new e(Float64Array,v.C),G,k,S,N,z,P,E,L,F,M,V,H,U,q,W,ee,ne=0,le=0,ge=[],oe,te;for(y.fastLocalMoves&&(G=new a(v.C));T;){if(M=v.C,T=!1,A=!0,y.fastLocalMoves){for(te=0,P=y.randomWalk?x(M):0,E=0;E<M;E++,P++)L=P%M,G.enqueue(L);for(;G.size!==0;){for(L=G.dequeue(),le++,V=0,D.clear(),w=v.belongings[L],k=v.starts[L],S=v.starts[L+1];k<S;k++)F=v.neighborhood[k],N=v.weights[k],R=v.belongings[F],V+=N,d(D,R,N);for(q=v.fastDeltaWithOwnCommunity(L,V,D.get(w)||0,w),U=w,z=0;z<D.size;z++)R=D.dense[z],R!==w&&(H=D.vals[z],ne++,ee=v.fastDelta(L,V,H,R),W=h(U,w,R,ee,q),W&&(q=ee,U=R));if(q<0){if(U=v.isolate(L,V),U===w)continue}else{if(U===w)continue;v.move(L,V,U)}for(T=!0,te++,k=v.starts[L],S=v.starts[L+1];k<S;k++)F=v.neighborhood[k],R=v.belongings[F],R!==U&&G.enqueue(F)}ge.push(te)}else for(oe=[],ge.push(oe);A;){for(A=!1,te=0,P=y.randomWalk?x(M):0,E=0;E<M;E++,P++){for(L=P%M,le++,V=0,D.clear(),w=v.belongings[L],k=v.starts[L],S=v.starts[L+1];k<S;k++)F=v.neighborhood[k],N=v.weights[k],R=v.belongings[F],V+=N,d(D,R,N);for(q=v.fastDeltaWithOwnCommunity(L,V,D.get(w)||0,w),U=w,z=0;z<D.size;z++)R=D.dense[z],R!==w&&(H=D.vals[z],ne++,ee=v.fastDelta(L,V,H,R),W=h(U,w,R,ee,q),W&&(q=ee,U=R));if(q<0){if(U=v.isolate(L,V),U===w)continue}else{if(U===w)continue;v.move(L,V,U)}A=!0,te++}oe.push(te),T=A||T}T&&v.zoomOut()}var se={index:v,deltaComputations:ne,nodesVisited:le,moves:ge};return se}function p(g,b,y){var v=new l(b,{getEdgeWeight:y.getEdgeWeight,keepDendrogram:g,resolution:y.resolution}),x=i(y.rng),T=!0,A=!0,w,R,D=new e(Float64Array,v.C),G,k,S,N,z,P,E,L,F,M,V,H,U,q,W,ee,ne,le,ge,oe=0,te=0,se=[],ye,Q;for(y.fastLocalMoves&&(G=new a(v.C));T;){if(H=v.C,T=!1,A=!0,y.fastLocalMoves){for(Q=0,L=y.randomWalk?x(H):0,F=0;F<H;F++,L++)M=L%H,G.enqueue(M);for(;G.size!==0;){for(M=G.dequeue(),te++,U=0,q=0,D.clear(),w=v.belongings[M],k=v.starts[M],S=v.starts[M+1],N=v.offsets[M];k<S;k++)z=k<N,V=v.neighborhood[k],P=v.weights[k],R=v.belongings[V],z?q+=P:U+=P,d(D,R,P);for(ne=v.deltaWithOwnCommunity(M,U,q,D.get(w)||0,w),ee=w,E=0;E<D.size;E++)R=D.dense[E],R!==w&&(W=D.vals[E],oe++,ge=v.delta(M,U,q,W,R),le=h(ee,w,R,ge,ne),le&&(ne=ge,ee=R));if(ne<0){if(ee=v.isolate(M,U,q),ee===w)continue}else{if(ee===w)continue;v.move(M,U,q,ee)}for(T=!0,Q++,k=v.starts[M],S=v.starts[M+1];k<S;k++)V=v.neighborhood[k],R=v.belongings[V],R!==ee&&G.enqueue(V)}se.push(Q)}else for(ye=[],se.push(ye);A;){for(A=!1,Q=0,L=y.randomWalk?x(H):0,F=0;F<H;F++,L++){for(M=L%H,te++,U=0,q=0,D.clear(),w=v.belongings[M],k=v.starts[M],S=v.starts[M+1],N=v.offsets[M];k<S;k++)z=k<N,V=v.neighborhood[k],P=v.weights[k],R=v.belongings[V],z?q+=P:U+=P,d(D,R,P);for(ne=v.deltaWithOwnCommunity(M,U,q,D.get(w)||0,w),ee=w,E=0;E<D.size;E++)R=D.dense[E],R!==w&&(W=D.vals[E],oe++,ge=v.delta(M,U,q,W,R),le=h(ee,w,R,ge,ne),le&&(ne=ge,ee=R));if(ne<0){if(ee=v.isolate(M,U,q),ee===w)continue}else{if(ee===w)continue;v.move(M,U,q,ee)}A=!0,Q++}ye.push(Q),T=A||T}T&&v.zoomOut()}var K={index:v,deltaComputations:oe,nodesVisited:te,moves:se};return K}function _(g,b,y,v){if(!n(y))throw new Error("graphology-communities-louvain: the given graph is not a valid graphology instance.");var x=t(y);if(x==="mixed")throw new Error("graphology-communities-louvain: cannot run the algorithm on a true mixed graph.");v=r(v,u);var T=0;if(y.size===0){if(g){y.forEachNode(function(k){y.setNodeAttribute(k,v.nodeCommunityAttribute,T++)});return}var A={};return y.forEachNode(function(k){A[k]=T++}),b?{communities:A,count:y.order,deltaComputations:0,dendrogram:null,level:0,modularity:NaN,moves:null,nodesVisited:0,resolution:v.resolution}:A}var w=x==="undirected"?f:p,R=w(b,y,v),D=R.index;if(!b){if(g){D.assign(v.nodeCommunityAttribute);return}return D.collect()}var G={count:D.C,deltaComputations:R.deltaComputations,dendrogram:D.dendrogram,level:D.level,modularity:D.modularity(),moves:R.moves,nodesVisited:R.nodesVisited,resolution:v.resolution};return g?(D.assign(v.nodeCommunityAttribute),G):(G.communities=D.collect(),G)}var m=_.bind(null,!1,!1);return m.assign=_.bind(null,!0,!1),m.detailed=_.bind(null,!1,!0),m.defaults=u,cr=m,cr}var Zl=Kl();const Ql=Hr(Zl);var hr,Ma;function Jl(){if(Ma)return hr;Ma=1;var r=0,n=1,t=2,e=3,a=4,i=5,s=6,o=7,l=8,u=9,d=0,c=1,h=2,f=0,p=1,_=2,m=3,g=4,b=5,y=6,v=7,x=8,T=3,A=10,w=3,R=9,D=10;return hr=function(k,S,N){var z,P,E,L,F,M,V,H,U,q,W=S.length,ee=N.length,ne=k.adjustSizes,le=k.barnesHutTheta*k.barnesHutTheta,ge,oe,te,se,ye,Q,K,B=[];for(E=0;E<W;E+=A)S[E+a]=S[E+t],S[E+i]=S[E+e],S[E+t]=0,S[E+e]=0;if(k.outboundAttractionDistribution){for(ge=0,E=0;E<W;E+=A)ge+=S[E+s];ge/=W/A}if(k.barnesHutOptimize){var fe=1/0,ve=-1/0,me=1/0,J=-1/0,be,we,Oe;for(E=0;E<W;E+=A)fe=Math.min(fe,S[E+r]),ve=Math.max(ve,S[E+r]),me=Math.min(me,S[E+n]),J=Math.max(J,S[E+n]);var Pe=ve-fe,ke=J-me;for(Pe>ke?(me-=(Pe-ke)/2,J=me+Pe):(fe-=(ke-Pe)/2,ve=fe+ke),B[0+f]=-1,B[0+p]=(fe+ve)/2,B[0+_]=(me+J)/2,B[0+m]=Math.max(ve-fe,J-me),B[0+g]=-1,B[0+b]=-1,B[0+y]=0,B[0+v]=0,B[0+x]=0,z=1,E=0;E<W;E+=A)for(P=0,Oe=T;;)if(B[P+b]>=0){S[E+r]<B[P+p]?S[E+n]<B[P+_]?be=B[P+b]:be=B[P+b]+R:S[E+n]<B[P+_]?be=B[P+b]+R*2:be=B[P+b]+R*3,B[P+v]=(B[P+v]*B[P+y]+S[E+r]*S[E+s])/(B[P+y]+S[E+s]),B[P+x]=(B[P+x]*B[P+y]+S[E+n]*S[E+s])/(B[P+y]+S[E+s]),B[P+y]+=S[E+s],P=be;continue}else if(B[P+f]<0){B[P+f]=E;break}else{if(B[P+b]=z*R,H=B[P+m]/2,U=B[P+b],B[U+f]=-1,B[U+p]=B[P+p]-H,B[U+_]=B[P+_]-H,B[U+m]=H,B[U+g]=U+R,B[U+b]=-1,B[U+y]=0,B[U+v]=0,B[U+x]=0,U+=R,B[U+f]=-1,B[U+p]=B[P+p]-H,B[U+_]=B[P+_]+H,B[U+m]=H,B[U+g]=U+R,B[U+b]=-1,B[U+y]=0,B[U+v]=0,B[U+x]=0,U+=R,B[U+f]=-1,B[U+p]=B[P+p]+H,B[U+_]=B[P+_]-H,B[U+m]=H,B[U+g]=U+R,B[U+b]=-1,B[U+y]=0,B[U+v]=0,B[U+x]=0,U+=R,B[U+f]=-1,B[U+p]=B[P+p]+H,B[U+_]=B[P+_]+H,B[U+m]=H,B[U+g]=B[P+g],B[U+b]=-1,B[U+y]=0,B[U+v]=0,B[U+x]=0,z+=4,S[B[P+f]+r]<B[P+p]?S[B[P+f]+n]<B[P+_]?be=B[P+b]:be=B[P+b]+R:S[B[P+f]+n]<B[P+_]?be=B[P+b]+R*2:be=B[P+b]+R*3,B[P+y]=S[B[P+f]+s],B[P+v]=S[B[P+f]+r],B[P+x]=S[B[P+f]+n],B[be+f]=B[P+f],B[P+f]=-1,S[E+r]<B[P+p]?S[E+n]<B[P+_]?we=B[P+b]:we=B[P+b]+R:S[E+n]<B[P+_]?we=B[P+b]+R*2:we=B[P+b]+R*3,be===we)if(Oe--){P=be;continue}else{Oe=T;break}B[we+f]=E;break}}if(k.barnesHutOptimize)for(oe=k.scalingRatio,E=0;E<W;E+=A)for(P=0;;)if(B[P+b]>=0)if(Q=Math.pow(S[E+r]-B[P+v],2)+Math.pow(S[E+n]-B[P+x],2),q=B[P+m],4*q*q/Q<le){if(te=S[E+r]-B[P+v],se=S[E+n]-B[P+x],ne===!0?Q>0?(K=oe*S[E+s]*B[P+y]/Q,S[E+t]+=te*K,S[E+e]+=se*K):Q<0&&(K=-oe*S[E+s]*B[P+y]/Math.sqrt(Q),S[E+t]+=te*K,S[E+e]+=se*K):Q>0&&(K=oe*S[E+s]*B[P+y]/Q,S[E+t]+=te*K,S[E+e]+=se*K),P=B[P+g],P<0)break;continue}else{P=B[P+b];continue}else{if(M=B[P+f],M>=0&&M!==E&&(te=S[E+r]-S[M+r],se=S[E+n]-S[M+n],Q=te*te+se*se,ne===!0?Q>0?(K=oe*S[E+s]*S[M+s]/Q,S[E+t]+=te*K,S[E+e]+=se*K):Q<0&&(K=-oe*S[E+s]*S[M+s]/Math.sqrt(Q),S[E+t]+=te*K,S[E+e]+=se*K):Q>0&&(K=oe*S[E+s]*S[M+s]/Q,S[E+t]+=te*K,S[E+e]+=se*K)),P=B[P+g],P<0)break;continue}else for(oe=k.scalingRatio,L=0;L<W;L+=A)for(F=0;F<L;F+=A)te=S[L+r]-S[F+r],se=S[L+n]-S[F+n],ne===!0?(Q=Math.sqrt(te*te+se*se)-S[L+l]-S[F+l],Q>0?(K=oe*S[L+s]*S[F+s]/Q/Q,S[L+t]+=te*K,S[L+e]+=se*K,S[F+t]-=te*K,S[F+e]-=se*K):Q<0&&(K=100*oe*S[L+s]*S[F+s],S[L+t]+=te*K,S[L+e]+=se*K,S[F+t]-=te*K,S[F+e]-=se*K)):(Q=Math.sqrt(te*te+se*se),Q>0&&(K=oe*S[L+s]*S[F+s]/Q/Q,S[L+t]+=te*K,S[L+e]+=se*K,S[F+t]-=te*K,S[F+e]-=se*K));for(U=k.gravity/k.scalingRatio,oe=k.scalingRatio,E=0;E<W;E+=A)K=0,te=S[E+r],se=S[E+n],Q=Math.sqrt(Math.pow(te,2)+Math.pow(se,2)),k.strongGravityMode?Q>0&&(K=oe*S[E+s]*U):Q>0&&(K=oe*S[E+s]*U/Q),S[E+t]-=te*K,S[E+e]-=se*K;for(oe=1*(k.outboundAttractionDistribution?ge:1),V=0;V<ee;V+=w)L=N[V+d],F=N[V+c],H=N[V+h],ye=Math.pow(H,k.edgeWeightInfluence),te=S[L+r]-S[F+r],se=S[L+n]-S[F+n],ne===!0?(Q=Math.sqrt(te*te+se*se)-S[L+l]-S[F+l],k.linLogMode?k.outboundAttractionDistribution?Q>0&&(K=-oe*ye*Math.log(1+Q)/Q/S[L+s]):Q>0&&(K=-oe*ye*Math.log(1+Q)/Q):k.outboundAttractionDistribution?Q>0&&(K=-oe*ye/S[L+s]):Q>0&&(K=-oe*ye)):(Q=Math.sqrt(Math.pow(te,2)+Math.pow(se,2)),k.linLogMode?k.outboundAttractionDistribution?Q>0&&(K=-oe*ye*Math.log(1+Q)/Q/S[L+s]):Q>0&&(K=-oe*ye*Math.log(1+Q)/Q):k.outboundAttractionDistribution?(Q=1,K=-oe*ye/S[L+s]):(Q=1,K=-oe*ye)),Q>0&&(S[L+t]+=te*K,S[L+e]+=se*K,S[F+t]-=te*K,S[F+e]-=se*K);var Fe,ue,Se,j,ie,re;if(ne===!0)for(E=0;E<W;E+=A)S[E+u]!==1&&(Fe=Math.sqrt(Math.pow(S[E+t],2)+Math.pow(S[E+e],2)),Fe>D&&(S[E+t]=S[E+t]*D/Fe,S[E+e]=S[E+e]*D/Fe),ue=S[E+s]*Math.sqrt((S[E+a]-S[E+t])*(S[E+a]-S[E+t])+(S[E+i]-S[E+e])*(S[E+i]-S[E+e])),Se=Math.sqrt((S[E+a]+S[E+t])*(S[E+a]+S[E+t])+(S[E+i]+S[E+e])*(S[E+i]+S[E+e]))/2,j=.1*Math.log(1+Se)/(1+Math.sqrt(ue)),ie=S[E+r]+S[E+t]*(j/k.slowDown),S[E+r]=ie,re=S[E+n]+S[E+e]*(j/k.slowDown),S[E+n]=re);else for(E=0;E<W;E+=A)S[E+u]!==1&&(ue=S[E+s]*Math.sqrt((S[E+a]-S[E+t])*(S[E+a]-S[E+t])+(S[E+i]-S[E+e])*(S[E+i]-S[E+e])),Se=Math.sqrt((S[E+a]+S[E+t])*(S[E+a]+S[E+t])+(S[E+i]+S[E+e])*(S[E+i]+S[E+e]))/2,j=S[E+o]*Math.log(1+Se)/(1+Math.sqrt(ue)),S[E+o]=Math.min(1,Math.sqrt(j*(Math.pow(S[E+t],2)+Math.pow(S[E+e],2))/(1+Math.sqrt(ue)))),ie=S[E+r]+S[E+t]*(j/k.slowDown),S[E+r]=ie,re=S[E+n]+S[E+e]*(j/k.slowDown),S[E+n]=re);return{}},hr}var st={},Wa;function eu(){if(Wa)return st;Wa=1;var r=10,n=3;return st.assign=function(t){t=t||{};var e=Array.prototype.slice.call(arguments).slice(1),a,i,s;for(a=0,s=e.length;a<s;a++)if(e[a])for(i in e[a])t[i]=e[a][i];return t},st.validateSettings=function(t){return"linLogMode"in t&&typeof t.linLogMode!="boolean"?{message:"the `linLogMode` setting should be a boolean."}:"outboundAttractionDistribution"in t&&typeof t.outboundAttractionDistribution!="boolean"?{message:"the `outboundAttractionDistribution` setting should be a boolean."}:"adjustSizes"in t&&typeof t.adjustSizes!="boolean"?{message:"the `adjustSizes` setting should be a boolean."}:"edgeWeightInfluence"in t&&typeof t.edgeWeightInfluence!="number"?{message:"the `edgeWeightInfluence` setting should be a number."}:"scalingRatio"in t&&!(typeof t.scalingRatio=="number"&&t.scalingRatio>=0)?{message:"the `scalingRatio` setting should be a number >= 0."}:"strongGravityMode"in t&&typeof t.strongGravityMode!="boolean"?{message:"the `strongGravityMode` setting should be a boolean."}:"gravity"in t&&!(typeof t.gravity=="number"&&t.gravity>=0)?{message:"the `gravity` setting should be a number >= 0."}:"slowDown"in t&&!(typeof t.slowDown=="number"||t.slowDown>=0)?{message:"the `slowDown` setting should be a number >= 0."}:"barnesHutOptimize"in t&&typeof t.barnesHutOptimize!="boolean"?{message:"the `barnesHutOptimize` setting should be a boolean."}:"barnesHutTheta"in t&&!(typeof t.barnesHutTheta=="number"&&t.barnesHutTheta>=0)?{message:"the `barnesHutTheta` setting should be a number >= 0."}:null},st.graphToByteArrays=function(t,e){var a=t.order,i=t.size,s={},o,l=new Float32Array(a*r),u=new Float32Array(i*n);return o=0,t.forEachNode(function(d,c){s[d]=o,l[o]=c.x,l[o+1]=c.y,l[o+2]=0,l[o+3]=0,l[o+4]=0,l[o+5]=0,l[o+6]=1,l[o+7]=1,l[o+8]=c.size||1,l[o+9]=c.fixed?1:0,o+=r}),o=0,t.forEachEdge(function(d,c,h,f,p,_,m){var g=s[h],b=s[f],y=e(d,c,h,f,p,_,m);l[g+6]+=y,l[b+6]+=y,u[o]=g,u[o+1]=b,u[o+2]=y,o+=n}),{nodes:l,edges:u}},st.assignLayoutChanges=function(t,e,a){var i=0;t.updateEachNodeAttributes(function(s,o){return o.x=e[i],o.y=e[i+1],i+=r,a?a(s,o):o})},st.readGraphPositions=function(t,e){var a=0;t.forEachNode(function(i,s){e[a]=s.x,e[a+1]=s.y,a+=r})},st.collectLayoutChanges=function(t,e,a){for(var i=t.nodes(),s={},o=0,l=0,u=e.length;o<u;o+=r){if(a){var d=Object.assign({},t.getNodeAttributes(i[l]));d.x=e[o],d.y=e[o+1],d=a(i[l],d),s[i[l]]={x:d.x,y:d.y}}else s[i[l]]={x:e[o],y:e[o+1]};l++}return s},st.createWorker=function(e){var a=window.URL||window.webkitURL,i=e.toString(),s=a.createObjectURL(new Blob(["("+i+").call(this);"],{type:"text/javascript"})),o=new Worker(s);return a.revokeObjectURL(s),o},st}var fr,Ba;function tu(){return Ba||(Ba=1,fr={linLogMode:!1,outboundAttractionDistribution:!1,adjustSizes:!1,edgeWeightInfluence:1,scalingRatio:1,strongGravityMode:!1,gravity:1,slowDown:1,barnesHutOptimize:!1,barnesHutTheta:.5}),fr}var gr,Oa;function nu(){if(Oa)return gr;Oa=1;var r=Hn(),n=vo().createEdgeWeightGetter,t=Jl(),e=eu(),a=tu();function i(l,u,d){if(!r(u))throw new Error("graphology-layout-forceatlas2: the given graph is not a valid graphology instance.");typeof d=="number"&&(d={iterations:d});var c=d.iterations;if(typeof c!="number")throw new Error("graphology-layout-forceatlas2: invalid number of iterations.");if(c<=0)throw new Error("graphology-layout-forceatlas2: you should provide a positive number of iterations.");var h=n("getEdgeWeight"in d?d.getEdgeWeight:"weight").fromEntry,f=typeof d.outputReducer=="function"?d.outputReducer:null,p=e.assign({},a,d.settings),_=e.validateSettings(p);if(_)throw new Error("graphology-layout-forceatlas2: "+_.message);var m=e.graphToByteArrays(u,h),g;for(g=0;g<c;g++)t(p,m.nodes,m.edges);if(l){e.assignLayoutChanges(u,m.nodes,f);return}return e.collectLayoutChanges(u,m.nodes)}function s(l){var u=typeof l=="number"?l:l.order;return{barnesHutOptimize:u>2e3,strongGravityMode:!0,gravity:.05,scalingRatio:10,slowDown:1+Math.log(u)}}var o=i.bind(null,!1);return o.assign=i.bind(null,!0),o.inferSettings=s,gr=o,gr}var ru=nu();const au=Hr(ru);function Ar(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function Zr(r,n){if(r){if(typeof r=="string")return Ar(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?Ar(r,n):void 0}}function iu(r){if(Array.isArray(r))return r}function ou(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n===0){if(Object(t)!==t)return;l=!1}else for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function su(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function De(r,n){return iu(r)||ou(r,n)||Zr(r,n)||su()}function $(r,n){var t=typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(!t){if(Array.isArray(r)||(t=Zr(r))||n){t&&(r=t);var e=0,a=function(){};return{s:a,n:function(){return e>=r.length?{done:!0}:{done:!1,value:r[e++]}},e:function(l){throw l},f:a}}throw new TypeError(`Invalid attempt to iterate non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}var i,s=!0,o=!1;return{s:function(){t=t.call(r)},n:function(){var l=t.next();return s=l.done,l},e:function(l){o=!0,i=l},f:function(){try{s||t.return==null||t.return()}finally{if(o)throw i}}}}function et(){return Float32Array.of(1,0,0,0,1,0,0,0,1)}function xn(r,n,t){return r[0]=n,r[4]=typeof t=="number"?t:n,r}function Ua(r,n){var t=Math.sin(n),e=Math.cos(n);return r[0]=e,r[1]=t,r[3]=-t,r[4]=e,r}function ja(r,n,t){return r[6]=n,r[7]=t,r}function ht(r,n){var t=r[0],e=r[1],a=r[2],i=r[3],s=r[4],o=r[5],l=r[6],u=r[7],d=r[8],c=n[0],h=n[1],f=n[2],p=n[3],_=n[4],m=n[5],g=n[6],b=n[7],y=n[8];return r[0]=c*t+h*i+f*l,r[1]=c*e+h*s+f*u,r[2]=c*a+h*o+f*d,r[3]=p*t+_*i+m*l,r[4]=p*e+_*s+m*u,r[5]=p*a+_*o+m*d,r[6]=g*t+b*i+y*l,r[7]=g*e+b*s+y*u,r[8]=g*a+b*o+y*d,r}function po(r,n){var t=Math.cos(n),e=Math.sin(n);return{x:t*r.x+e*r.y,y:-e*r.x+t*r.y}}function cn(r,n){var t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:1,e=r[0],a=r[1],i=r[3],s=r[4],o=r[6],l=r[7],u=n.x,d=n.y;return{x:u*e+d*i+o*t,y:u*a+d*s+l*t}}function lu(r,n){var t=r.height/r.width,e=n.height/n.width;return t<1&&e>1||t>1&&e<1?1:Math.min(Math.max(e,1/e),Math.max(1/t,t))}function Tt(r,n,t,e,a){var i=r.angle,s=r.ratio,o=r.x,l=r.y,u=n.width,d=n.height,c=et(),h=Math.min(u,d)-2*e,f=lu(n,t);return a?(ht(c,ja(et(),o,l)),ht(c,xn(et(),s)),ht(c,Ua(et(),i)),ht(c,xn(et(),u/h/2/f,d/h/2/f))):(ht(c,xn(et(),2*(h/u)*f,2*(h/d)*f)),ht(c,Ua(et(),-i)),ht(c,xn(et(),1/s)),ht(c,ja(et(),-o,-l))),c}function uu(r,n,t){var e=cn(r,{x:Math.cos(n.angle),y:Math.sin(n.angle)},0),a=e.x,i=e.y;return 1/Math.sqrt(Math.pow(a,2)+Math.pow(i,2))/t.width}function mo(r,n,t,e,a){var i=Math.floor(n/a*e),s=Math.floor(r.drawingBufferHeight/a-t/a*e);return[i,s]}var an={black:"#000000",silver:"#C0C0C0",gray:"#808080",grey:"#808080",white:"#FFFFFF",maroon:"#800000",red:"#FF0000",purple:"#800080",fuchsia:"#FF00FF",green:"#008000",lime:"#00FF00",olive:"#808000",yellow:"#FFFF00",navy:"#000080",blue:"#0000FF",teal:"#008080",aqua:"#00FFFF",darkblue:"#00008B",mediumblue:"#0000CD",darkgreen:"#006400",darkcyan:"#008B8B",deepskyblue:"#00BFFF",darkturquoise:"#00CED1",mediumspringgreen:"#00FA9A",springgreen:"#00FF7F",cyan:"#00FFFF",midnightblue:"#191970",dodgerblue:"#1E90FF",lightseagreen:"#20B2AA",forestgreen:"#228B22",seagreen:"#2E8B57",darkslategray:"#2F4F4F",darkslategrey:"#2F4F4F",limegreen:"#32CD32",mediumseagreen:"#3CB371",turquoise:"#40E0D0",royalblue:"#4169E1",steelblue:"#4682B4",darkslateblue:"#483D8B",mediumturquoise:"#48D1CC",indigo:"#4B0082",darkolivegreen:"#556B2F",cadetblue:"#5F9EA0",cornflowerblue:"#6495ED",rebeccapurple:"#663399",mediumaquamarine:"#66CDAA",dimgray:"#696969",dimgrey:"#696969",slateblue:"#6A5ACD",olivedrab:"#6B8E23",slategray:"#708090",slategrey:"#708090",lightslategray:"#778899",lightslategrey:"#778899",mediumslateblue:"#7B68EE",lawngreen:"#7CFC00",chartreuse:"#7FFF00",aquamarine:"#7FFFD4",skyblue:"#87CEEB",lightskyblue:"#87CEFA",blueviolet:"#8A2BE2",darkred:"#8B0000",darkmagenta:"#8B008B",saddlebrown:"#8B4513",darkseagreen:"#8FBC8F",lightgreen:"#90EE90",mediumpurple:"#9370DB",darkviolet:"#9400D3",palegreen:"#98FB98",darkorchid:"#9932CC",yellowgreen:"#9ACD32",sienna:"#A0522D",brown:"#A52A2A",darkgray:"#A9A9A9",darkgrey:"#A9A9A9",lightblue:"#ADD8E6",greenyellow:"#ADFF2F",paleturquoise:"#AFEEEE",lightsteelblue:"#B0C4DE",powderblue:"#B0E0E6",firebrick:"#B22222",darkgoldenrod:"#B8860B",mediumorchid:"#BA55D3",rosybrown:"#BC8F8F",darkkhaki:"#BDB76B",mediumvioletred:"#C71585",indianred:"#CD5C5C",peru:"#CD853F",chocolate:"#D2691E",tan:"#D2B48C",lightgray:"#D3D3D3",lightgrey:"#D3D3D3",thistle:"#D8BFD8",orchid:"#DA70D6",goldenrod:"#DAA520",palevioletred:"#DB7093",crimson:"#DC143C",gainsboro:"#DCDCDC",plum:"#DDA0DD",burlywood:"#DEB887",lightcyan:"#E0FFFF",lavender:"#E6E6FA",darksalmon:"#E9967A",violet:"#EE82EE",palegoldenrod:"#EEE8AA",lightcoral:"#F08080",khaki:"#F0E68C",aliceblue:"#F0F8FF",honeydew:"#F0FFF0",azure:"#F0FFFF",sandybrown:"#F4A460",wheat:"#F5DEB3",beige:"#F5F5DC",whitesmoke:"#F5F5F5",mintcream:"#F5FFFA",ghostwhite:"#F8F8FF",salmon:"#FA8072",antiquewhite:"#FAEBD7",linen:"#FAF0E6",lightgoldenrodyellow:"#FAFAD2",oldlace:"#FDF5E6",magenta:"#FF00FF",deeppink:"#FF1493",orangered:"#FF4500",tomato:"#FF6347",hotpink:"#FF69B4",coral:"#FF7F50",darkorange:"#FF8C00",lightsalmon:"#FFA07A",orange:"#FFA500",lightpink:"#FFB6C1",pink:"#FFC0CB",gold:"#FFD700",peachpuff:"#FFDAB9",navajowhite:"#FFDEAD",moccasin:"#FFE4B5",bisque:"#FFE4C4",mistyrose:"#FFE4E1",blanchedalmond:"#FFEBCD",papayawhip:"#FFEFD5",lavenderblush:"#FFF0F5",seashell:"#FFF5EE",cornsilk:"#FFF8DC",lemonchiffon:"#FFFACD",floralwhite:"#FFFAF0",snow:"#FFFAFA",lightyellow:"#FFFFE0",ivory:"#FFFFF0"},bo=new Int8Array(4),kn=new Int32Array(bo.buffer,0,1),yo=new Float32Array(bo.buffer,0,1),du=/^\s*rgba?\s*\(/,cu=/^\s*rgba?\s*\(\s*([0-9]*)\s*,\s*([0-9]*)\s*,\s*([0-9]*)(?:\s*,\s*(.*)?)?\)\s*$/;function $n(r){var n=0,t=0,e=0,a=1,i=r.toLowerCase();if(i==="transparent")return{r:0,g:0,b:0,a:0};if(i in an)return $n(an[i]);if(r[0]==="#")r.length===4?(n=parseInt(r.charAt(1)+r.charAt(1),16),t=parseInt(r.charAt(2)+r.charAt(2),16),e=parseInt(r.charAt(3)+r.charAt(3),16)):(n=parseInt(r.charAt(1)+r.charAt(2),16),t=parseInt(r.charAt(3)+r.charAt(4),16),e=parseInt(r.charAt(5)+r.charAt(6),16)),r.length===9&&(a=parseInt(r.charAt(7)+r.charAt(8),16)/255);else if(du.test(r)){var s=r.match(cu);s&&(n=+s[1],t=+s[2],e=+s[3],s[4]&&(a=+s[4]))}return{r:n,g:t,b:e,a}}function hu(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=$n(r),e=t.r,a=t.g,i=t.b,s=t.a;return n?[e/255*s,a/255*s,i/255*s,s]:[e/255,a/255,i/255,s]}var Gt={};for(var _n in an)Gt[_n]=at(an[_n]),Gt[an[_n]]=Gt[_n];function fu(r,n,t,e,a){return kn[0]=e<<24|t<<16|n<<8|r,kn[0]=kn[0]&4278190079,yo[0]}function at(r){if(r=r.toLowerCase(),typeof Gt[r]<"u")return Gt[r];var n=$n(r),t=n.r,e=n.g,a=n.b,i=n.a;i=i*255|0;var s=fu(t,e,a,i);return Gt[r]=s,s}function wt(r,n){yo[0]=at(r);var t=kn[0],e=t&255,a=t>>8&255,i=t>>16&255,s=t>>24&255;return[e,a,i,s]}function Mn(r){var n=r>>>8&255,t=r>>>16&255,e=r>>>24&255,a=r&255;return(a<<24|e<<16|t<<8|n)>>>0}function xo(r,n,t,e){return(t<<24|n<<16|r<<8|e)>>>0}function gu(r,n,t,e,a,i){var s=mo(r,t,e,a,i),o=De(s,2),l=o[0],u=o[1],d=new Uint8Array(4);r.bindFramebuffer(r.FRAMEBUFFER,n),r.readPixels(l,u,1,1,r.RGBA,r.UNSIGNED_BYTE,d);var c=De(d,4),h=c[0],f=c[1],p=c[2],_=c[3];return[h,f,p,_]}function vu(r){var n=$n(r),t=n.r,e=n.g,a=n.b,i=n.a,s=(t/255).toFixed(6),o=(e/255).toFixed(6),l=(a/255).toFixed(6),u=i.toFixed(6);return"vec4(".concat(s,", ").concat(o,", ").concat(l,", ").concat(u,")")}function pu(r,n){if(typeof r!="object"||!r)return r;var t;if(typeof Symbol<"u"&&(t=r[Symbol.toPrimitive])!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return String(r)}function _o(r){var n=pu(r,"string");return typeof n=="symbol"?n:n+""}function I(r,n,t){return(n=_o(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function Ha(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function Y(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?Ha(Object(t),!0).forEach(function(e){I(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):Ha(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function xe(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function $a(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,_o(e.key),e)}}function _e(r,n,t){return n&&$a(r.prototype,n),t&&$a(r,t),Object.defineProperty(r,"prototype",{writable:!1}),r}function zt(r){return zt=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},zt(r)}function To(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(To=function(){return!!r})()}function mu(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function bu(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return mu(r)}function Me(r,n,t){return n=zt(n),bu(r,To()?Reflect.construct(n,t||[],zt(r).constructor):n.apply(r,t))}function Rr(r,n){return Rr=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},Rr(r,n)}function We(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&Rr(r,n)}function yu(r){if(Array.isArray(r))return Ar(r)}function xu(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function _u(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function ce(r){return yu(r)||xu(r)||Zr(r)||_u()}function Ee(r){"@babel/helpers - typeof";return Ee=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},Ee(r)}function gt(r){return Ee(r)==="object"&&r!==null&&"attribute"in r}function Tu(){var r=`
float sdf_circle(vec2 uv, float size) {
  return length(uv) - size;
}
`;return{name:"circle",glsl:r,uniforms:[]}}function So(r){var n,t=WebGL2RenderingContext,e=t.UNSIGNED_BYTE,a=(n=void 0)!==null&&n!==void 0?n:{attribute:"color"};if(!gt(a)){var i=a,s=`
vec4 layer_fill() {
  return `.concat(vu(i),`;
}
`);return{name:"fill",uniforms:[],attributes:[],glsl:s}}var o=a.attribute,l=`
vec4 layer_fill(vec4 v_fillColor) {
  return v_fillColor;
}
`;return{name:"fill",uniforms:[],attributes:[{name:"fillColor",size:4,type:e,normalized:!0,source:o}],glsl:l}}function Ht(r){{var n=`
// Plain solid color layer
vec4 layer_plain(EdgeContext ctx) {
  return v_color;
}
`;return{name:"plain",glsl:n,uniforms:[],attributes:[]}}}function Eo(){var r=`
// Position at parameter t ∈ [0, 1]
vec2 path_straight_position(float t, vec2 source, vec2 target) {
  return mix(source, target, t);
}

// Total length of the path (analytical - more efficient than sampling)
float path_straight_length(vec2 source, vec2 target) {
  return length(target - source);
}
`;return{name:"straight",segments:1,minBodyLengthRatio:0,linearParameterization:!0,glsl:r,uniforms:[],attributes:[]}}function wo(r){var n={},t=n.segments,e=t===void 0?32:t,a=`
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
`;return{name:"loop",segments:e,glsl:a,needsNodeSize:!0,uniforms:[],attributes:[{name:"loopRadius",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopAngle",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopSpread",size:1,type:WebGL2RenderingContext.FLOAT},{name:"loopFixedOrientation",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{loopRadius:{type:"number",default:4},loopAngle:{type:"number",default:Math.PI/4},loopSpread:{type:"number",default:80*Math.PI/180},loopFixedOrientation:{type:"number",default:0}},spread:{variable:"loopRadius",compute:function(s){return s+4}}}}function Su(r){return Ee(r)==="object"&&"glsl"in r&&!("attributes"in r)}function Eu(r){return Ee(r)==="object"&&"glsl"in r&&!("attributes"in r)}var Dr={shapes:[Tu()],variables:{},layers:[So()],label:{},backdrop:{},labelAttachments:{}},Ln={paths:[Eo(),wo()],extremities:[],variables:{},layers:[Ht()],defaultHead:"none",defaultTail:"none",label:{}},Cr=["nodes","topNodes"],kr=["edges","topEdges"],Lr=[].concat(kr,Cr),wu={nodes:Dr,edges:Ln,depthLayers:ce(Lr)},Au=function(n){return n},Ru=function(n){return n*n},Du=function(n){return n*(2-n)},Cu=function(n){return(n*=2)<1?.5*n*n:-.5*(--n*(n-2)-1)},ku=function(n){return n*n*n},Lu=function(n){return--n*n*n+1},Pu=function(n){return(n*=2)<1?.5*n*n*n:.5*((n-=2)*n*n+2)},Iu=function(n){return n===0?0:Math.pow(2,10*(n-1))},Fu=function(n){return n===1?1:1-Math.pow(2,-10*n)},Nu=function(n){return n===0?0:n===1?1:n<.5?Math.pow(2,10*(2*n-1))/2:(2-Math.pow(2,-10*(2*n-1)))/2},Va={linear:Au,quadraticIn:Ru,quadraticOut:Du,quadraticInOut:Cu,cubicIn:ku,cubicOut:Lu,cubicInOut:Pu,exponentialIn:Iu,exponentialOut:Fu,exponentialInOut:Nu};function Ao(r){return r?typeof r=="function"?r:Va[r]:Va.linear}function Qr(r){return Ee(r)==="object"&&r!==null&&"attribute"in r}function Ro(r){return typeof r=="function"}function Do(r){return Ee(r)==="object"&&r!==null&&"when"in r&&typeof r.when=="function"&&"then"in r}function Co(r){return Ee(r)==="object"&&r!==null&&"whenState"in r&&"then"in r}function ko(r){return Ee(r)==="object"&&r!==null&&"whenData"in r&&"then"in r}var Gu={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,isDragged:!1},zu={isHovered:!1,isLabelHovered:!1,isHidden:!1,isHighlighted:!1,parallelIndex:0,parallelCount:1},Mu={isIdle:!0,isPanning:!1,isZooming:!1,isDragging:!1,hasHovered:!1,hasHighlighted:!1};function Wu(r){return Y(Y({},Gu),r)}function Bu(r){return Y(Y({},zu),r)}function qa(r){return Y(Y({},Mu),r)}var Lo={x:{attribute:"x"},y:{attribute:"y"},size:{whenState:"isHovered",then:{attribute:"size",defaultValue:12},else:{attribute:"size",defaultValue:10}},color:{attribute:"color",defaultValue:"#666"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"},labelVisibility:{whenState:"isHovered",then:"visible",else:"auto"},backdropVisibility:{whenState:"isHovered",then:"visible",else:"hidden"},backdropColor:"#ffffff",backdropShadowColor:"rgba(0, 0, 0, 0.5)",backdropShadowBlur:12,backdropPadding:6},Po={size:{attribute:"size",defaultValue:1},color:{attribute:"color",defaultValue:"#ccc"},label:{attribute:"label"},visibility:{whenState:"isHidden",then:"hidden",else:"visible"}},Xa={nodes:Lo,edges:Po},vr={nodes:Y(Y({},Lo),{},{depth:{whenState:"isHovered",then:"topNodes",else:"nodes"}}),edges:Y(Y({},Po),{},{depth:{whenState:["isHighlighted","isHovered"],then:"topEdges",else:"edges"}})};function Ou(r){return"min"in r||"max"in r||"minValue"in r||"maxValue"in r||"easing"in r}function Uu(r){return"dict"in r}function Vn(r,n){return typeof r=="string"?n[r]===!0:Array.isArray(r)?r.every(function(t){return n[t]===!0}):Ee(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=De(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function ju(r,n){var t=n[r.attribute];return t===void 0?r.defaultValue:t}function Hu(r,n,t){var e,a,i,s,o=n[r.attribute];if(o===void 0)return r.defaultValue;var l=Number(o);if(isNaN(l))return r.defaultValue;if(r.min===void 0&&r.max===void 0)return l;var u=(e=r.minValue)!==null&&e!==void 0?e:l,d=(a=r.maxValue)!==null&&a!==void 0?a:l;if(d===u){var c;return(c=r.min)!==null&&c!==void 0?c:l}var h=(l-u)/(d-u);h=Math.max(0,Math.min(1,h));var f=Ao(r.easing);h=f(h);var p=(i=r.min)!==null&&i!==void 0?i:0,_=(s=r.max)!==null&&s!==void 0?s:1;return p+h*(_-p)}function $u(r,n){var t=n[r.attribute];if(t===void 0)return r.defaultValue;var e=String(t);return e in r.dict?r.dict[e]:r.defaultValue}function Vu(r,n,t){return Uu(r)?$u(r,n):Ou(r)?Hu(r,n):ju(r,n)}function Io(r,n){return typeof r=="string"?!!n[r]:Array.isArray(r)?r.every(function(t){return!!n[t]}):Ee(r)==="object"&&r!==null?Object.entries(r).every(function(t){var e=De(t,2),a=e[0],i=e[1];return n[a]===i}):!1}function Pn(r,n,t,e,a,i){if(r==null)return i;if(Ee(r)!=="object"&&typeof r!="function")return r;if(Do(r)){var s=r.when(n,t,e,a)?r.then:r.else;return s===void 0?i:Pn(s,n,t,e,a,i)}if(Co(r)){var o=Vn(r.whenState,t)?r.then:r.else;return o===void 0?i:Pn(o,n,t,e,a,i)}if(ko(r)){var l=Io(r.whenData,n)?r.then:r.else;return l===void 0?i:Pn(l,n,t,e,a,i)}if(Ro(r)){var u=r(n,t,e,a);return u??i}if(Qr(r)){var d=Vu(r,n);return d??i}return r}function tt(r){if(r==null)return"static";if(Do(r))return"graph-state";if(Co(r)){var n=tt(r.then),t=r.else!==void 0?tt(r.else):"static";return Ye("item-state",Ye(n,t))}if(ko(r)){var e=tt(r.then),a=r.else!==void 0?tt(r.else):"static";return Ye(e,a)}return Ro(r)?"graph-state":(Qr(r),"static")}function Ye(r,n){return r==="graph-state"||n==="graph-state"?"graph-state":r==="item-state"||n==="item-state"?"item-state":"static"}function Ya(r){if(!r)return{dependency:"static",xAttribute:null,yAttribute:null};var n=Array.isArray(r)?r:[r],t="static",e=null,a=null,i=$(n),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if("matchData"in o&&"cases"in o)for(var l=o.cases,u=0,d=Object.values(l);u<d.length;u++)for(var c=d[u],h=0,f=Object.values(c);h<f.length;h++){var p=f[h];t=Ye(t,tt(p))}else if("matchState"in o&&"cases"in o){t=Ye(t,"item-state");for(var _=o.cases,m=0,g=Object.values(_);m<g.length;m++)for(var b=g[m],y=0,v=Object.values(b);y<v.length;y++){var x=v[y];t=Ye(t,tt(x))}}else if("when"in o&&"then"in o)t="graph-state";else if("whenState"in o){t=Ye(t,"item-state");var T=o.then;if(T&&Ee(T)==="object")for(var A=0,w=Object.values(T);A<w.length;A++){var R=w[A];t=Ye(t,tt(R))}var D=o.else;if(D&&Ee(D)==="object")for(var G=0,k=Object.values(D);G<k.length;G++){var S=k[G];t=Ye(t,tt(S))}}else if("whenData"in o){var N=o.then;if(N&&Ee(N)==="object")for(var z=0,P=Object.values(N);z<P.length;z++){var E=P[z];t=Ye(t,tt(E))}var L=o.else;if(L&&Ee(L)==="object")for(var F=0,M=Object.values(L);F<M.length;F++){var V=M[F];t=Ye(t,tt(V))}}else for(var H=0,U=Object.entries(o);H<U.length;H++){var q=De(U[H],2),W=q[0],ee=q[1];if(!ea.has(W)&&(t=Ye(t,tt(ee)),(W==="x"||W==="y")&&Qr(ee))){var ne=ee.attribute;W==="x"&&!e&&(e=ne),W==="y"&&!a&&(a=ne)}}}}catch(le){i.e(le)}finally{i.f()}return{dependency:t,xAttribute:e,yAttribute:a}}var ft={size:10,color:"#666",opacity:1,shape:"circle",rotationAlignment:"viewport",labelRotationAlignment:"viewport",visibility:"visible",depth:"nodes",zIndex:0,label:"",labelColor:"#000",labelSize:12,labelFont:"sans-serif",labelVisibility:"auto",labelPosition:"right",labelAngle:0,labelDepth:"nodes",backdropVisibility:"hidden",backdropColor:"transparent",backdropShadowColor:"transparent",backdropShadowBlur:0,backdropPadding:0,backdropBorderColor:"transparent",backdropBorderWidth:0,backdropCornerRadius:0,backdropLabelPadding:-1,backdropArea:"both",labelAttachment:null,labelAttachmentPlacement:"below"},Jr={size:1,color:"#ccc",opacity:1,path:"straight",selfLoopPath:"loop",parallelSpread:.25,tail:"none",head:"none",visibility:"visible",depth:"edges",zIndex:0,label:"",labelColor:"#666",labelVisibility:"auto",labelDepth:"edges"},ea=new Set(["when","whenState","whenData","then","else"]),Ka=Object.keys(ft),qu=Object.values(ft),Za=Object.keys(Jr),Xu=Object.values(Jr);function Ct(r,n,t,e,a,i,s){for(var o in n){var l;if(!ea.has(o)){var u=(l=r[o])!==null&&l!==void 0?l:s[o];r[o]=Pn(n[o],t,e,a,i,u)}}"depth"in n&&!("labelDepth"in n)&&(r.labelDepth=r.depth)}function Fo(r,n,t,e,a,i,s){var o=$(n),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if("matchData"in u&&"cases"in u){var d,c=String((d=t[u.matchData])!==null&&d!==void 0?d:""),h=u.cases;c in h&&Ct(r,h[c],t,e,a,i,s)}else if("matchState"in u&&"cases"in u){var f,p=String((f=e[u.matchState])!==null&&f!==void 0?f:""),_=u.cases;p in _&&Ct(r,_[p],t,e,a,i,s)}else if("when"in u&&"then"in u){var m=u.when;if(!m(t,e,a,i))continue;Ct(r,u.then,t,e,a,i,s)}else if("whenState"in u&&"then"in u){if(!Vn(u.whenState,e))continue;Ct(r,u.then,t,e,a,i,s)}else if("whenData"in u&&"then"in u){if(!Io(u.whenData,t))continue;Ct(r,u.then,t,e,a,i,s)}else Ct(r,u,t,e,a,i,s)}}catch(g){o.e(g)}finally{o.f()}}function Qa(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=Ka.length;l<u;l++)o[Ka[l]]=qu[l];if(o.x=void 0,o.y=void 0,o.labelBackgroundColor=void 0,o.labelBackgroundPadding=void 0,o.labelCursor=void 0,!r){var d,c,h,f,p;return o.x=(d=n.x)!==null&&d!==void 0?d:0,o.y=(c=n.y)!==null&&c!==void 0?c:0,s.size=(h=n.size)!==null&&h!==void 0?h:10,s.color=(f=n.color)!==null&&f!==void 0?f:"#666",s.label=(p=n.label)!==null&&p!==void 0?p:"",s}var _=Array.isArray(r)?r:[r];return Fo(o,_,n,t,e,a,ft),s}function Ja(r,n,t,e,a,i){for(var s=i||{},o=s,l=0,u=Za.length;l<u;l++)o[Za[l]]=Xu[l];if(!r){var d,c,h;return s.size=(d=n.size)!==null&&d!==void 0?d:1,s.color=(c=n.color)!==null&&c!==void 0?c:"#ccc",s.label=(h=n.label)!==null&&h!==void 0?h:"",s}var f=Array.isArray(r)?r:[r];return Fo(o,f,n,t,e,a,Jr),typeof o.labelPosition=="number"&&(o.labelPosition=void 0),s}function Yu(r,n,t){var e,a;if(r==null)return t;if(typeof r=="function")return(e=r(n))!==null&&e!==void 0?e:t;if(Ee(r)==="object"&&"when"in r){var i,s=r,o=s.when(n),l=o?s.then:s.else;return l===void 0?t:typeof l=="function"?(i=l(n))!==null&&i!==void 0?i:t:l??t}if(Ee(r)==="object"&&"whenState"in r){var u,d=r,c=Vn(d.whenState,n),h=c?d.then:d.else;return h===void 0?t:typeof h=="function"?(u=h(n))!==null&&u!==void 0?u:t:h??t}return(a=r)!==null&&a!==void 0?a:t}function ei(r,n){var t={};if(!r)return t;var e=Array.isArray(r)?r:[r],a=$(e),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;if("when"in s&&"then"in s){var o=s.when(n),l=o?s.then:s.else;l&&Ee(l)==="object"&&pr(t,l,n)}else if("whenState"in s&&"then"in s){var u=Vn(s.whenState,n),d=u?s.then:s.else;d&&Ee(d)==="object"&&pr(t,d,n)}else pr(t,s,n)}}catch(c){a.e(c)}finally{a.f()}return t}function pr(r,n,t){for(var e=0,a=Object.entries(n);e<a.length;e++){var i=De(a[e],2),s=i[0],o=i[1];ea.has(s)||(r[s]=Yu(o,t))}}var ta=(function(r){function n(){var t;return xe(this,n),t=Me(this,n),t.rawEmitter=t,t}return We(n,r),_e(n)})($r.EventEmitter),Ku=wu;function ti(r,n){var t=n.size;if(t!==0){var e=r.length;r.length+=t;var a=0;n.forEach(function(i){r[e+a]=i,a++})}}function Zu(r){r=r||{};for(var n=0,t=arguments.length<=1?0:arguments.length-1;n<t;n++){var e=n+1<1||arguments.length<=n+1?void 0:arguments[n+1];e&&Object.assign(r,e)}return r}function Jt(r,n){for(var t in n)if(Object.prototype.hasOwnProperty.call(n,t)&&n[t]!==r[t])return!0;return!1}function Qu(r,n){var t=r,e=n;for(var a in t)if(Object.prototype.hasOwnProperty.call(t,a)&&t[a]!==e[a])return!1;for(var i in e)if(Object.prototype.hasOwnProperty.call(e,i)&&e[i]!==t[i])return!1;return!0}function kt(r,n,t){t?r.add(n):r.delete(n)}var Ju=Hn();const ed=Hr(Ju);var td={easing:"quadraticInOut",duration:150};function St(r){return r.labelVisibility==="visible"&&r.visibility!=="hidden"}function ni(r){return r.backdropVisibility==="visible"&&r.visibility!=="hidden"}function mr(r){return[r.rotationAlignment==="graph"?1:0,r.labelRotationAlignment==="graph"?1:0]}function ri(r,n,t){var e=r[n];if(e)for(var a=0;a<e.length;a++){var i=e[a];if(!(t<i.offset||t>=i.offset+i.count)){if(i.count===1)e.splice(a,1);else if(t===i.offset)i.offset++,i.count--;else if(t===i.offset+i.count-1)i.count--;else{var s=t+1,o=i.offset+i.count-s;i.count=t-i.offset,e.splice(a+1,0,{offset:s,count:o})}return}}}function ai(r,n,t){if(!r[n]){r[n]=[{offset:t,count:1}];return}for(var e=r[n],a=e.length,i=0;i<e.length;i++)if(t<e[i].offset){a=i;break}var s=a>0?e[a-1]:null,o=a<e.length?e[a]:null,l=s&&s.offset+s.count===t,u=o&&t+1===o.offset;l&&u?(s.count+=1+o.count,e.splice(a,1)):l?s.count++:u?(o.offset--,o.count++):e.splice(a,0,{offset:t,count:1})}function nd(r){if(!ed(r))throw new Error("Sigma: invalid graph instance.")}function Pr(r){var n=De(r.x,2),t=n[0],e=n[1],a=De(r.y,2),i=a[0],s=a[1],o=Math.max(e-t,s-i),l=(e+t)/2,u=(s+i)/2;(o===0||Math.abs(o)===1/0||isNaN(o))&&(o=1),isNaN(l)&&(l=0),isNaN(u)&&(u=0);var d=function(h){return{x:.5+(h.x-l)/o,y:.5+(h.y-u)/o}};return d.applyTo=function(c){c.x=.5+(c.x-l)/o,c.y=.5+(c.y-u)/o},d.inverse=function(c){return{x:l+o*(c.x-.5),y:u+o*(c.y-.5)}},d.ratio=o,d}var na={hideEdgesOnMove:!1,hideLabelsOnMove:!1,renderLabels:!0,renderEdgeLabels:!1,edgeLabelAnchors:"nodeLabels",enableEdgeEvents:!1,nodeLabelEvents:!1,edgeLabelEvents:!1,pickingDownSizingRatio:2,nodePickingPadding:0,edgePickingPadding:4,labelPickingPadding:10,stagePadding:30,minEdgeThickness:1.7,antiAliasingFeather:1,antialiasEdges:!0,antialiasNodes:!0,dragTimeout:100,draggedEventsTolerance:3,inertiaDuration:200,inertiaRatio:3,zoomDuration:250,zoomingRatio:1.7,doubleClickTimeout:300,doubleClickZoomingRatio:2.2,doubleClickZoomingDuration:200,tapMoveTolerance:10,zoomToSizeRatioFunction:Math.sqrt,itemSizesReference:"positions",autoRescale:!0,autoRescaleContent:"positions",enableNodeDrag:!1,getDraggedNodes:function(n){return[n]},dragPositionToAttributes:null,labelDensity:1,labelGridCellSize:100,labelRenderedSizeThreshold:6,labelPixelSnapping:!0,minCameraRatio:null,maxCameraRatio:null,enableCameraZooming:!0,enableCameraPanning:!0,enableCameraRotation:!0,enableCameraMouseRotation:!0,cameraPanBoundaries:null,gestureTarget:"graph",sharedGestureWheelMessage:"Use Ctrl + scroll to zoom the graph",sharedGestureAppleWheelMessage:"Use ⌘ + scroll to zoom the graph",sharedGestureTouchMessage:"Use two fingers to move the graph",allowInvalidContainer:!1,DEBUG_displayPickingLayer:!1,DEBUG_logShaders:!1,DEBUG_logRenderStats:!1,DEBUG_gpuTimerQueries:!1};function br(r){if(typeof r.labelDensity!="number"||r.labelDensity<0)throw new Error("Settings: invalid `labelDensity`. Expecting a positive number.");var n=r.minCameraRatio,t=r.maxCameraRatio;if(typeof n=="number"&&typeof t=="number"&&t<n)throw new Error("Settings: invalid camera ratio boundaries. Expecting `maxCameraRatio` to be greater than `minCameraRatio`.")}function rd(r){return Zu({},na,r)}var ad=new Set(["italic","oblique"]),id=new Set(["bold","bolder","lighter"]);function yr(r){for(var n="normal",t="normal",e=r.trim(),a=e.split(/\s+/),i=0,s=0;s<a.length;s++){var o=a[s].toLowerCase();if(ad.has(o))t=o,i=s+1;else if(id.has(o)||/^\d{3}$/.test(o))n=o,i=s+1;else if(o==="normal")i=s+1;else break}var l=a.slice(i).join(" ");return{family:l||e,weight:n,style:t}}function hn(r,n,t){var e=document.createElement(r);if(n)for(var a in n)e.style[a]=n[a];if(t)for(var i in t)e.setAttribute(i,t[i]);return e}function Ir(){return typeof window.devicePixelRatio<"u"?window.devicePixelRatio:1}function od(r){var n=r.type===WebGL2RenderingContext.FLOAT&&!r.normalized,t=r.type===WebGL2RenderingContext.UNSIGNED_BYTE&&r.size===4&&r.normalized;if(!n&&!t)throw new Error('Attribute "'.concat(r.name,'" is invalid: only non-normalized FLOAT and normalized UNSIGNED_BYTE with size 4 are supported.'));return r.normalized?1:r.size}function xr(r){var n=0;return r.forEach(function(t){return n+=od(t)}),n}function No(r,n,t){var e=r==="VERTEX"?n.VERTEX_SHADER:n.FRAGMENT_SHADER,a=n.createShader(e);if(a===null)throw new Error("loadShader: error while creating the shader");n.shaderSource(a,t),n.compileShader(a);var i=n.getShaderParameter(a,n.COMPILE_STATUS);if(!i){var s=n.getShaderInfoLog(a);throw n.deleteShader(a),new Error(`loadShader: error while compiling the shader:
`.concat(s,`
`).concat(t))}return a}function ra(r,n){return No("VERTEX",r,n)}function aa(r,n){return No("FRAGMENT",r,n)}function ia(r,n){var t=r.createProgram();if(t===null)throw new Error("loadProgram: error while creating the program.");var e,a;for(e=0,a=n.length;e<a;e++)r.attachShader(t,n[e]);r.linkProgram(t);var i=r.getProgramParameter(t,r.LINK_STATUS);if(!i){var s=r.getProgramInfoLog(t);throw r.deleteProgram(t),new Error("loadProgram: error while linking the program: ".concat(s))}return t}function ii(r){var n=r.gl,t=r.buffer,e=r.program,a=r.vertexShader,i=r.fragmentShader;n.deleteShader(a),n.deleteShader(i),n.deleteProgram(e),n.deleteBuffer(t)}function Ie(r){return r%1===0?r.toFixed(1):r.toString()}var Wn=new Map,Go=new Map,sd=0;function zo(r,n){var t,e=(t=r.variables)===null||t===void 0||(t=t[n.source||n.name.replace(/^a_/,"")])===null||t===void 0?void 0:t.default,a=typeof e=="number"?e:typeof n.defaultValue=="number"?n.defaultValue:0;return Ie(a)}function qn(r,n,t){var e,a=arguments.length>3&&arguments[3]!==void 0?arguments[3]:function(s){return"v_".concat(s.name.replace(/^a_/,""))},i=[n,t].concat(ce(r.uniforms.filter(function(s){return s.type==="float"}).map(function(s){var o;return Ie((o=s.value)!==null&&o!==void 0?o:0)})),ce(((e=r.attributes)!==null&&e!==void 0?e:[]).map(a)));return"sdf_".concat(r.name,"(").concat(i.join(", "),")")}function ld(r){var n,t=r.name,e=r.uniforms.filter(function(s){return s.type==="float"&&s.value!==void 0&&s.value!==0}).map(function(s){return"".concat(s.name.replace("u_",""),"=").concat(s.value)}).sort(),a=((n=r.attributes)!==null&&n!==void 0?n:[]).map(function(s){var o;return"".concat(s.name,"@").concat((o=s.source)!==null&&o!==void 0?o:"","=").concat(zo(r,s))}),i=[].concat(ce(e),ce(a));return i.length>0&&(t+="#"+i.join("#")),t}function ud(r){var n=ld(r);if(!Wn.has(n)){var t={},e=$(r.uniforms),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.type==="float"&&i.value!==void 0&&(t[i.name]=i.value)}}catch(s){e.e(s)}finally{e.f()}Wn.set(n,{shape:r,uniformValues:t,slug:n}),Go.set(n,sd++)}return n}function In(r){var n;return(n=Go.get(r))!==null&&n!==void 0?n:-1}function Mo(r){var n=[],t=new Set,e=new Set,a=/mat2 rotate2D\(float angle\)\s*\{[^}]+\}/,i=$(r),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;if(!e.has(o.name)){e.add(o.name);var l=o.glsl;a.test(l)&&(t.has("rotate2D")?l=l.replace(a,""):t.add("rotate2D")),n.push(l)}}}catch(u){i.e(u)}finally{i.f()}return n.join(`
`)}function dd(){return Mo(Array.from(Wn.values()).map(function(r){return r.shape}))}function cd(r){var n=Array.from(Wn.entries());if(n.length===0)return`
float querySDF(int shapeId, vec2 uv, float size) {
  return length(uv) - size;
}
`;var t=n.map(function(e,a){var i=De(e,2),s=i[0],o=i[1].shape,l=qn(o,"uv","size",function(u){var d=u.name.replace(/^a_/,"");return r!=null&&r.has(d)?"g_".concat(d):zo(o,u)});return"    case ".concat(a,": return ").concat(l,"; // ").concat(s)}).join(`
`);return`
float querySDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(t,`
    default: return length(uv) - size;
  }
}
`)}function oa(r){return Mo(r)}function gn(r){return ce(new Map(r.flatMap(function(n){return n.uniforms}).map(function(n){return[n.name,n]})).values())}function hd(r,n){if(r.length===0)return`
void queryNodeSDF(int shapeId, vec2 uv, float size) {
  context.sdf = length(uv) - size;
  context.inradiusFactor = 1.0;
}
`;var t=function(c){return qn(c,"uv","size")},e=function(c){var h,f;return(h=c.inradiusFactorGLSL)!==null&&h!==void 0?h:Ie((f=c.inradiusFactor)!==null&&f!==void 0?f:1)};if(r.length===1){var a=r[0];return`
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
`)}var on={right:0,left:1,above:2,below:3,over:4},fn=5,oi=3,Wo=`
float matrixScaleX = length(vec2(u_matrix[0][0], u_matrix[1][0]));
float nodeRadiusGraphSpace = nodeSize * u_correctionRatio / u_sizeRatio * 2.0;
float nodeRadiusNDC = nodeRadiusGraphSpace * matrixScaleX;
float nodeRadiusPixels = nodeRadiusNDC * u_resolution.x / 2.0;
`,Bo=`
mat2 rotate2D(float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return mat2(c, -s, s, c);
}
`,Oo=`
vec2 getLabelDirection(float positionMode) {
  if (positionMode < 0.5) return vec2(1.0, 0.0);   // Right
  if (positionMode < 1.5) return vec2(-1.0, 0.0);  // Left
  if (positionMode < 2.5) return vec2(0.0, -1.0);  // Above
  if (positionMode < 3.5) return vec2(0.0, 1.0);   // Below
  return vec2(0.0);                                 // Over (centered)
}
`,fd=`
float sdfBox(vec2 p, vec2 halfSize) {
  vec2 d = abs(p) - halfSize;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
`,gd=`
float sdfRotatedBox(vec2 p, vec2 halfSize, float angle) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfBox(rotatedP, halfSize);
}
`,vd=`
float sdfRoundedBox(vec2 p, vec2 halfSize, float radius) {
  vec2 d = abs(p) - halfSize + radius;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius;
}
`,pd=`
float sdfRoundedRotatedBox(vec2 p, vec2 halfSize, float angle, float radius) {
  float c = cos(-angle);
  float s = sin(-angle);
  vec2 rotatedP = mat2(c, -s, s, c) * p;
  return sdfRoundedBox(rotatedP, halfSize, radius);
}
`,Uo=`
vec2 labelBoxCenter(float positionMode, float labelStart, vec2 halfSize, float textHalfY) {
  if (positionMode < 0.5) return vec2(labelStart + halfSize.x, 0.0);    // right
  if (positionMode < 1.5) return vec2(-(labelStart + halfSize.x), 0.0); // left
  if (positionMode < 2.5) return vec2(0.0, -(labelStart + textHalfY));  // above
  if (positionMode < 3.5) return vec2(0.0, labelStart + textHalfY);     // below
  return vec2(0.0);                                                     // over
}
`,sa=2,dt=`
vec4 readNodeData(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(sa,`;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),Rt=`
vec4 readNodeFlags(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(sa,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  return texelFetch(nodeDataTexture, coord, 0);
}
`),md=`
vec4 readNodeColor(sampler2D nodeDataTexture, int nodeDataTextureWidth, int nodeIndex) {
  int t = nodeIndex * `.concat(sa,` + 1;
  ivec2 coord = ivec2(t % nodeDataTextureWidth, t / nodeDataTextureWidth);
  vec4 texel = texelFetch(nodeDataTexture, coord, 0);
  float r = floor(texel.b / 65536.0);
  float g = floor(mod(texel.b, 65536.0) / 256.0);
  float b = mod(texel.b, 256.0);
  return vec4(r / 255.0, g / 255.0, b / 255.0, texel.a);
}
`),$t=`
vec4 readFrameTexel(sampler2D frameTexture, int frameTextureWidth, int index) {
  ivec2 coord = ivec2(index % frameTextureWidth, index / frameTextureWidth);
  return texelFetch(frameTexture, coord, 0);
}
`;function bd(r,n){var t=function(s){return qn(s,"uv","size")};if(r.length===1)return{code:si(t(r[0])),multiShape:!1};var e=r.map(function(i,s){return"    case ".concat(n?n[s]:s,": return ").concat(t(i),";")}).join(`
`),a=`
float queryShapeSDF(int shapeId, vec2 uv, float size) {
  switch (shapeId) {
`.concat(e,`
    default: return `).concat(t(r[0]),`;
  }
}
int g_shapeId;
`).concat(si("queryShapeSDF(g_shapeId, uv, size)"),`
`);return{code:a,multiShape:!0}}function si(r){return`
float findEdgeDistance(vec2 direction, float size) {
  float lo = 0.0, hi = 2.0;
  for (int i = 0; i < 8; i++) {
    float mid = (lo + hi) * 0.5;
    vec2 uv = direction * mid;
    if (`.concat(r,` < 0.0) lo = mid; else hi = mid;
  }
  return (lo + hi) * 0.5;
}
`)}function yd(r,n){for(;!{}.hasOwnProperty.call(r,n)&&(r=zt(r))!==null;);return r}function Fr(){return Fr=typeof Reflect<"u"&&Reflect.get?Reflect.get.bind():function(r,n,t){var e=yd(r,n);if(e){var a=Object.getOwnPropertyDescriptor(e,n);return a.get?a.get.call(arguments.length<3?r:t):a.value}},Fr.apply(null,arguments)}function ze(r,n,t,e){var a=Fr(zt(r.prototype),n,t);return typeof a=="function"?function(i){return a.apply(t,i)}:a}var xd=1024,_d=1.5,jo=-1,la=(function(){function r(n,t){var e=arguments.length>2&&arguments[2]!==void 0?arguments[2]:xd;xe(this,r),I(this,"texture",null),I(this,"dirty",!1),I(this,"dirtyRangeStart",1/0),I(this,"dirtyRangeEnd",-1),I(this,"indexMap",new Map),I(this,"freeIndices",[]),I(this,"nextIndex",0),this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.TEXELS_PER_ITEM=t,this.capacity=this.roundUpToPowerOfTwo(e);var a=this.computeTextureDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.data=new Float32Array(this.textureWidth*this.textureHeight*4),this.createTexture()}return _e(r,[{key:"computeTextureDimensions",value:function(t){var e=t*this.TEXELS_PER_ITEM,a=Math.min(e,this.maxTextureSize),i=Math.ceil(e/a);return{width:a,height:i}}},{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"createTexture",value:function(){var t=this.gl;this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,t.RGBA32F,this.textureWidth,this.textureHeight,0,t.RGBA,t.FLOAT,this.data),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.bindTexture(t.TEXTURE_2D,null)}},{key:"resize",value:function(t){if(!(t<=this.capacity)){var e=this.roundUpToPowerOfTwo(Math.ceil(t*_d)),a=this.gl,i=this.computeTextureDimensions(e),s=new Float32Array(i.width*i.height*4);s.set(this.data),this.texture&&a.deleteTexture(this.texture),this.data=s,this.capacity=e,this.textureWidth=i.width,this.textureHeight=i.height,this.createTexture(),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.nextIndex}}},{key:"allocate",value:function(t){var e=this.indexMap.get(t);if(e!==void 0)return e;var a;return this.freeIndices.length>0?a=this.freeIndices.pop():(a=this.nextIndex++,a>=this.capacity&&this.resize(a+1)),this.indexMap.set(t,a),a}},{key:"free",value:function(t){var e=this.indexMap.get(t);if(e!==void 0){this.indexMap.delete(t),this.freeIndices.push(e);for(var a=e*this.TEXELS_PER_ITEM*4,i=0;i<this.TEXELS_PER_ITEM*4;i++)this.data[a+i]=0;this.markDirty(e)}}},{key:"getIndex",value:function(t){var e;return(e=this.indexMap.get(t))!==null&&e!==void 0?e:-1}},{key:"has",value:function(t){return this.indexMap.has(t)}},{key:"markDirty",value:function(t){this.dirty=!0,this.dirtyRangeStart=Math.min(this.dirtyRangeStart,t),this.dirtyRangeEnd=Math.max(this.dirtyRangeEnd,t+1)}},{key:"upload",value:function(){if(!(!this.dirty||!this.texture)){var t=this.gl,e=this.textureWidth;t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture);var a=this.dirtyRangeStart*this.TEXELS_PER_ITEM,i=Math.min(this.dirtyRangeEnd*this.TEXELS_PER_ITEM,this.capacity*this.TEXELS_PER_ITEM);if(a<i)for(var s=Math.floor(a/e),o=Math.floor((i-1)/e),l=s;l<=o;l++){var u=l*e,d=Math.min(u+e,this.capacity*this.TEXELS_PER_ITEM),c=Math.max(a,u),h=Math.min(i,d);if(c<h){var f=c-u,p=h-c,_=this.data.subarray(c*4,h*4);t.texSubImage2D(t.TEXTURE_2D,0,f,l,p,1,t.RGBA,t.FLOAT,_)}}t.bindTexture(t.TEXTURE_2D,null),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getCapacity",value:function(){return this.capacity}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"getTexelsPerItem",value:function(){return this.TEXELS_PER_ITEM}},{key:"getCount",value:function(){return this.indexMap.size}},{key:"getHighWaterMark",value:function(){return this.nextIndex}},{key:"isDirty",value:function(){return this.dirty}},{key:"clear",value:function(){this.indexMap.clear(),this.freeIndices=[],this.nextIndex=0,this.data.fill(0),this.dirty=!0,this.dirtyRangeStart=0,this.dirtyRangeEnd=this.capacity}},{key:"restore",value:function(){this.createTexture(),this.dirty=!1,this.dirtyRangeStart=1/0,this.dirtyRangeEnd=-1}},{key:"kill",value:function(){this.texture&&(this.gl.deleteTexture(this.texture),this.texture=null),this.indexMap.clear(),this.freeIndices=[]}}])})();function Ze(r){var n={},t={},e=0,a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");d in n||(n[d]=e,t[d]=u,e+=u.size)}}catch(c){o.e(c)}finally{o.f()}}}catch(c){a.e(c)}finally{a.f()}return{floatsPerItem:e,texelsPerItem:Math.max(1,Math.ceil(e/4)),offsets:n,specs:t}}var Xn=(function(r){function n(t,e,a){var i;return xe(this,n),i=Me(this,n,[t,e.texelsPerItem,a]),i.floatsPerItem=e.floatsPerItem,i}return We(n,r),_e(n,[{key:"updateAllAttributes",value:function(e,a){var i=this.indexMap.get(e);i===void 0&&(i=this.allocate(e));for(var s=i*this.TEXELS_PER_ITEM*4,o=Math.min(a.length,this.floatsPerItem),l=0;l<o;l++)this.data[s+l]=a[l];this.markDirty(i)}},{key:"updateAllAttributesAtRow",value:function(e,a){e>=this.capacity&&this.resize(e+1);for(var i=e*this.TEXELS_PER_ITEM*4,s=Math.min(a.length,this.floatsPerItem),o=0;o<s;o++)this.data[i+o]=a[o];this.markDirty(e)}}])})(la);function Yn(r,n,t){for(var e=[],a=new Set,i=0;i<r.length;i++){var s=r[i],o=$(s.attributes),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.name.replace(/^a_/,"");if(!a.has(d)){a.add(d);var c=n.offsets[d];if(c!==void 0){var h=t?.get(i);e.push({sourceKey:u.source||d,packedOffset:c,size:u.size,isColor:u.size===4&&!!u.normalized,defaultNum:typeof u.defaultValue=="number"?u.defaultValue:u.defaultValue===!0?1:0,defaultColor:typeof u.defaultValue=="string"?u.defaultValue:"",sourceIndex:i,hasLifecycleHook:!!(h!=null&&h.getAttributeData)})}}}}catch(f){o.e(f)}finally{o.f()}}return e}function Kn(r,n,t,e,a,i){t.fill(0);for(var s=0,o=r.length;s<o;s++){var l=r[s],u=l.packedOffset,d=void 0;if(l.hasLifecycleHook){var c=a.get(l.sourceIndex-i);d=c.getAttributeData(n,l.sourceKey),d===null&&(d=n[l.sourceKey])}else d=n[l.sourceKey];if(l.isColor){var h=typeof d=="string"?d:l.defaultColor||e,f=wt(h),p=De(f,4),_=p[0],m=p[1],g=p[2],b=p[3];t[u]=_/255,t[u+1]=m/255,t[u+2]=g/255,t[u+3]=b/255}else if(l.size===1)t[u]=typeof d=="number"?d:typeof d=="boolean"?d?1:0:l.defaultNum;else{var y=Array.isArray(d)?d:null;if(y)for(var v=0;v<l.size;v++){var x;t[u+v]=(x=y[v])!==null&&x!==void 0?x:0}}}}var Tn=["r","g","b","a"];function Mt(r,n){var t=r.offsets,e=r.specs,a=r.texelsPerItem,i=r.floatsPerItem,s=Object.keys(t);if(s.length===0||i===0)return{fetchCode:"",varyingAssignments:""};var o=n.varPrefix,l=n.baseTexelExpr,u=n.textureWidthUniform,d=n.textureSamplerUniform,c=n.outputPrefix,h=c===void 0?"v_":c,f=[];f.push("  int ".concat(o,"BaseTexel = ").concat(l,";")),f.push("");for(var p=0;p<a;p++)f.push("  ivec2 ".concat(o,"Coord").concat(p," = ivec2((").concat(o,"BaseTexel + ").concat(p,") % ").concat(u,", (").concat(o,"BaseTexel + ").concat(p,") / ").concat(u,");")),f.push("  vec4 ".concat(o,"Texel").concat(p," = texelFetch(").concat(d,", ").concat(o,"Coord").concat(p,", 0);"));f.push("");for(var _=[],m=function(){var v=b[g],x=e[v],T=t[v],A=Math.floor(T/4),w=T%4,R="".concat(o,"Texel").concat(A),D="".concat(o,"Texel").concat(A+1),G="".concat(o,"Fetched_").concat(v);if(x.size===1)f.push("  float ".concat(G," = ").concat(R,".").concat(Tn[w],";"));else if(x.size===4&&w===0)f.push("  vec4 ".concat(G," = ").concat(R,";"));else{var k=w+x.size;if(k<=4){var S="vec".concat(x.size),N=Tn.slice(w,k).join("");f.push("  ".concat(S," ").concat(G," = ").concat(R,".").concat(N,";"))}else{var z=x.size===4?"vec4":"vec".concat(x.size),P=Tn.slice(w).map(function(F){return"".concat(R,".").concat(F)}),E=Tn.slice(0,k-4).map(function(F){return"".concat(D,".").concat(F)}),L=[].concat(ce(P),ce(E)).join(", ");f.push("  ".concat(z," ").concat(G," = ").concat(z,"(").concat(L,");"))}}_.push("  ".concat(h).concat(v," = ").concat(G,";"))},g=0,b=s;g<b.length;g++)m();return{fetchCode:f.join(`
`),varyingAssignments:_.join(`
`)}}function ua(r,n,t){if(!(!n||t.type==="sampler2D"))switch(t.type){case"float":r.uniform1f(n,t.value);break;case"int":case"bool":r.uniform1i(n,t.value);break;case"vec2":r.uniform2fv(n,t.value);break;case"vec3":r.uniform3fv(n,t.value);break;case"vec4":r.uniform4fv(n,t.value);break;case"mat3":r.uniformMatrix3fv(n,!1,t.value);break;case"mat4":r.uniformMatrix4fv(n,!1,t.value);break}}var Td=I(I(I(I(I(I(I(I({},WebGL2RenderingContext.BOOL,1),WebGL2RenderingContext.BYTE,1),WebGL2RenderingContext.UNSIGNED_BYTE,1),WebGL2RenderingContext.SHORT,2),WebGL2RenderingContext.UNSIGNED_SHORT,2),WebGL2RenderingContext.INT,4),WebGL2RenderingContext.UNSIGNED_INT,4),WebGL2RenderingContext.FLOAT,4);function Sn(r){var n=r.match(/^(#version[^\n]*\n)/);return n?n[1]+`#define PICKING_MODE
`+r.slice(n[1].length):`#define PICKING_MODE
`+r}var mt=(function(){function r(n,t,e){xe(this,r),I(this,"floats",new Float32Array),I(this,"ints",new Uint32Array),I(this,"constantArray",new Float32Array),I(this,"capacity",0),I(this,"verticesCount",0),I(this,"bufferGeneration",0),I(this,"uploadedGeneration",new Map),I(this,"constantBufferGeneration",0),I(this,"uploadedConstantGeneration",new Map),I(this,"renderOffset",0),I(this,"renderCount",-1),I(this,"debugStats",{drawCalls:0,verticesDrawn:0,bufferUploadBytes:0}),I(this,"shadersLogged",!1),I(this,"pickProgram",null);var a=this.getDefinition();if(this.VERTICES=a.VERTICES,this.VERTEX_SHADER_SOURCE=a.VERTEX_SHADER_SOURCE,this.FRAGMENT_SHADER_SOURCE=a.FRAGMENT_SHADER_SOURCE,this.UNIFORMS=a.UNIFORMS,this.ATTRIBUTES=a.ATTRIBUTES,this.METHOD=a.METHOD,this.CONSTANT_ATTRIBUTES="CONSTANT_ATTRIBUTES"in a?a.CONSTANT_ATTRIBUTES:[],this.CONSTANT_DATA="CONSTANT_DATA"in a?a.CONSTANT_DATA:[],this.isInstanced="CONSTANT_ATTRIBUTES"in a,this.ATTRIBUTES_ITEMS_COUNT=xr(this.ATTRIBUTES),this.STRIDE=this.VERTICES*this.ATTRIBUTES_ITEMS_COUNT,this.renderer=e,this.normalProgram=this.getProgramInfo("normal",n,a.VERTEX_SHADER_SOURCE,a.FRAGMENT_SHADER_SOURCE,null),this.pickProgram=this.getProgramInfo("pick",n,Sn(a.VERTEX_SHADER_SOURCE),Sn(a.FRAGMENT_SHADER_SOURCE),null),this.isInstanced){var i=xr(this.CONSTANT_ATTRIBUTES);if(this.CONSTANT_DATA.length!==this.VERTICES)throw new Error("Program: error while getting constant data (expected ".concat(this.VERTICES," items, received ").concat(this.CONSTANT_DATA.length," instead)"));this.constantArray=new Float32Array(this.CONSTANT_DATA.length*i);for(var s=0;s<this.CONSTANT_DATA.length;s++){var o=this.CONSTANT_DATA[s];if(o.length!==i)throw new Error("Program: error while getting constant data (one vector has ".concat(o.length," items instead of ").concat(i,")"));for(var l=0;l<o.length;l++)this.constantArray[s*i+l]=o[l]}this.STRIDE=this.ATTRIBUTES_ITEMS_COUNT}}return _e(r,[{key:"kill",value:function(){ii(this.normalProgram),this.pickProgram&&ii(this.pickProgram)}},{key:"resetDebugStats",value:function(){this.debugStats.drawCalls=0,this.debugStats.verticesDrawn=0,this.debugStats.bufferUploadBytes=0}},{key:"getProgramInfo",value:function(t,e,a,i,s){var o=e.createBuffer();if(o===null)throw new Error("Program: error while creating the WebGL buffer.");var l=ra(e,a),u=aa(e,i),d=ia(e,[l,u]),c={};this.UNIFORMS.forEach(function(p){var _=e.getUniformLocation(d,p);_&&(c[p]=_)});var h={};this.ATTRIBUTES.forEach(function(p){h[p.name]=e.getAttribLocation(d,p.name)});var f;if(this.isInstanced&&(this.CONSTANT_ATTRIBUTES.forEach(function(p){h[p.name]=e.getAttribLocation(d,p.name)}),f=e.createBuffer(),f===null))throw new Error("Program: error while creating the WebGL constant buffer.");return{name:t,program:d,gl:e,frameBuffer:s,buffer:o,constantBuffer:f||{},uniformLocations:c,attributeLocations:h,isPicking:t==="pick",vertexShader:l,fragmentShader:u}}},{key:"bindProgram",value:function(t){var e=this,a=0,i=t.gl,s=t.buffer;if(this.isInstanced){if(i.bindBuffer(i.ARRAY_BUFFER,t.constantBuffer),a=0,this.CONSTANT_ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!1)}),this.uploadedConstantGeneration.get(t.constantBuffer)!==this.constantBufferGeneration){var l;i.bufferData(i.ARRAY_BUFFER,this.constantArray,i.STATIC_DRAW),this.uploadedConstantGeneration.set(t.constantBuffer,this.constantBufferGeneration),(l=this.renderer)!==null&&l!==void 0&&l.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.constantArray.byteLength)}if(i.bindBuffer(i.ARRAY_BUFFER,t.buffer),a=this.renderOffset*this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a,!0)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var u;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(u=this.renderer)!==null&&u!==void 0&&u.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}}else if(i.bindBuffer(i.ARRAY_BUFFER,s),a=0,this.ATTRIBUTES.forEach(function(d){return a+=e.bindAttribute(d,t,a)}),this.uploadedGeneration.get(s)!==this.bufferGeneration){var o;i.bufferData(i.ARRAY_BUFFER,this.floats,i.DYNAMIC_DRAW),this.uploadedGeneration.set(s,this.bufferGeneration),(o=this.renderer)!==null&&o!==void 0&&o.getSetting("DEBUG_logRenderStats")&&(this.debugStats.bufferUploadBytes+=this.floats.byteLength)}i.bindBuffer(i.ARRAY_BUFFER,null)}},{key:"unbindProgram",value:function(t){var e=this;this.isInstanced?(this.CONSTANT_ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!1)}),this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t,!0)})):this.ATTRIBUTES.forEach(function(a){return e.unbindAttribute(a,t)})}},{key:"bindAttribute",value:function(t,e,a,i){var s=Td[t.type];if(typeof s!="number")throw new Error('Program.bind: yet unsupported attribute type "'.concat(t.type,'"'));var o=e.attributeLocations[t.name],l=e.gl;if(o!==-1){l.enableVertexAttribArray(o);var u=this.isInstanced?(i?this.ATTRIBUTES_ITEMS_COUNT:xr(this.CONSTANT_ATTRIBUTES))*Float32Array.BYTES_PER_ELEMENT:this.ATTRIBUTES_ITEMS_COUNT*Float32Array.BYTES_PER_ELEMENT;l.vertexAttribPointer(o,t.size,t.type,t.normalized||!1,u,a),this.isInstanced&&i&&l.vertexAttribDivisor(o,1)}return t.size*s}},{key:"unbindAttribute",value:function(t,e,a){var i=e.attributeLocations[t.name],s=e.gl;i!==-1&&(s.disableVertexAttribArray(i),this.isInstanced&&a&&s.vertexAttribDivisor(i,0))}},{key:"reallocate",value:function(t){t!==this.capacity&&(this.capacity=t,this.verticesCount=this.VERTICES*t,this.floats=new Float32Array(this.isInstanced?this.capacity*this.ATTRIBUTES_ITEMS_COUNT:this.verticesCount*this.ATTRIBUTES_ITEMS_COUNT),this.ints=new Uint32Array(this.floats.buffer),this.invalidateBuffers())}},{key:"invalidateBuffers",value:function(){this.bufferGeneration++,this.constantBufferGeneration++}},{key:"hasNothingToRender",value:function(){return this.verticesCount===0}},{key:"setTypedUniform",value:function(t,e){var a;ua(e.gl,(a=e.uniformLocations[t.name])!==null&&a!==void 0?a:null,t)}},{key:"renderProgram",value:function(t,e){var a=e.gl,i=e.program,s=e.isPicking;s?a.disable(a.BLEND):a.enable(a.BLEND),a.useProgram(i),this.setUniforms(t,e),this.drawWebGL(this.METHOD,e)}},{key:"render",value:function(t,e,a){var i;if(!this.shadersLogged&&(i=this.renderer)!==null&&i!==void 0&&i.getSetting("DEBUG_logShaders")&&(this.shadersLogged=!0,console.log("[sigma] DEBUG_logShaders: ".concat(this.constructor.name),{normal:{vertexShaderSource:this.VERTEX_SHADER_SOURCE,fragmentShaderSource:this.FRAGMENT_SHADER_SOURCE},pick:{vertexShaderSource:Sn(this.VERTEX_SHADER_SOURCE),fragmentShaderSource:Sn(this.FRAGMENT_SHADER_SOURCE)}})),!this.hasNothingToRender()){this.renderOffset=e??0,this.renderCount=a??-1;var s=this.normalProgram.gl;if(s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio),this.bindProgram(this.normalProgram),this.renderProgram(t,this.normalProgram),this.unbindProgram(this.normalProgram),this.pickProgram&&t.pickingFrameBuffer){var o=Math.ceil(t.width*t.pixelRatio/t.downSizingRatio),l=Math.ceil(t.height*t.pixelRatio/t.downSizingRatio);s.bindFramebuffer(s.FRAMEBUFFER,t.pickingFrameBuffer),s.viewport(0,0,o,l),this.bindProgram(this.pickProgram),this.renderProgram(t,this.pickProgram),this.unbindProgram(this.pickProgram),s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t.width*t.pixelRatio,t.height*t.pixelRatio)}}}},{key:"drawWebGL",value:function(t,e){var a,i=e.gl,s=this.renderCount>=0?this.renderCount:this.capacity;(a=this.renderer)!==null&&a!==void 0&&a.getSetting("DEBUG_logRenderStats")&&(this.debugStats.drawCalls++,this.debugStats.verticesDrawn+=s*this.VERTICES),this.isInstanced?i.drawArraysInstanced(t,0,this.VERTICES,s):i.drawArrays(t,this.renderOffset*this.VERTICES,s*this.VERTICES)}}])})(),_t=2,da=7,Sd={below:0,above:1,left:2,right:3};function Ed(){var r=`#version 300 es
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

`.concat(dt,`
`).concat(Rt,`
`).concat($t,`
`).concat(Uo,`
`).concat(Bo,`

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
  float gap = `).concat(_t.toFixed(1),` * zoomScale * u_pixelRatio;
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
`);return r}var wd=`#version 300 es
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
`;function Ad(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:fn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Ed(),c=wd,h=(function(f){function p(){var _;xe(this,p);for(var m=arguments.length,g=new Array(m),b=0;b<m;b++)g[b]=arguments[b];return _=Me(this,p,[].concat(g)),I(_,"totalCount",0),I(_,"bufferCapacity",0),_}return We(p,f),_e(p,[{key:"getDefinition",value:function(){var m=WebGL2RenderingContext,g=m.FLOAT,b=m.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:c,METHOD:b,UNIFORMS:["u_matrix","u_resolution","u_labelPixelSnapping","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_atlasTexture"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:g},{name:"a_atlasRect",size:4,type:g},{name:"a_attachmentSize",size:2,type:g},{name:"a_positionMode",size:1,type:g},{name:"a_attachmentPlacement",size:1,type:g},{name:"a_labelWidth",size:1,type:g},{name:"a_labelHeight",size:1,type:g},{name:"a_textHeight",size:1,type:g},{name:"a_labelAngle",size:1,type:g}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:g}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processAttachment",value:function(m,g){var b=this.floats,y=m*this.STRIDE;b[y++]=g.nodeIndex,b[y++]=g.atlasX,b[y++]=g.atlasY,b[y++]=g.atlasW,b[y++]=g.atlasH,b[y++]=g.attachWidth,b[y++]=g.attachHeight,b[y++]=g.positionMode,b[y++]=g.attachmentPlacement,b[y++]=g.labelWidth,b[y++]=g.labelHeight,b[y++]=g.textHeight,b[y++]=g.labelAngle}},{key:"setUniforms",value:function(m,g){var b=g.gl,y=g.uniformLocations;b.uniformMatrix3fv(y.u_matrix,!1,m.matrix),b.uniform2f(y.u_resolution,m.width*m.pixelRatio,m.height*m.pixelRatio),b.uniform1f(y.u_labelPixelSnapping,m.labelPixelSnapping),b.uniform1f(y.u_sizeRatio,m.sizeRatio),b.uniform1f(y.u_correctionRatio,m.correctionRatio),b.uniform1f(y.u_cameraAngle,m.cameraAngle),b.uniform1f(y.u_pixelRatio,m.pixelRatio),b.uniform1f(y.u_labelMargin,p.labelMargin),b.uniform1f(y.u_zoomLabelSizeRatio,1/u(m.zoomRatio)),b.uniform1i(y.u_nodeDataTexture,m.nodeDataTextureUnit),b.uniform1i(y.u_nodeDataTextureWidth,m.nodeDataTextureWidth),b.uniform1i(y.u_nodeFrameTexture,m.nodeFrameTextureUnit),b.uniform1i(y.u_nodeFrameTextureWidth,m.nodeFrameTextureWidth),b.uniform1i(y.u_atlasTexture,da)}},{key:"reallocateAttachments",value:function(m){this.totalCount=m,m>this.bufferCapacity&&(this.bufferCapacity=Math.max(m,Math.ceil(this.bufferCapacity*1.5)||10),ze(p,"reallocate",this)([this.bufferCapacity]))}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(m,g){var b=g.gl;this.totalCount!==0&&b.drawArraysInstanced(m,0,this.VERTICES,this.totalCount)}}])})(mt);return I(h,"labelMargin",l),new h(r,n,t)}var vt=5;function Zn(r,n){return[].concat(ce(n),ce(r.map(function(t){var e;return{attributes:(e=t.attributes)!==null&&e!==void 0?e:[]}})))}function Vt(r,n){var t=Ze(Zn(r,n)),e=new Set(r.flatMap(function(u){var d;return(d=u.attributes)!==null&&d!==void 0?d:[]}).map(function(u){return u.name.replace(/^a_/,"")})),a={},i={},s=$(e),o;try{for(s.s();!(o=s.n()).done;){var l=o.value;a[l]=t.offsets[l],i[l]=t.specs[l]}}catch(u){s.e(u)}finally{s.f()}return Y(Y({},t),{},{offsets:a,specs:i})}function Rd(r,n){var t=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_pickingPadding","u_nodeDataTexture","u_layerAttributeTexture"]),e=new Set,a=r.flatMap(function(f){return f.uniforms}).filter(function(f){return t.has(f.name)||e.has(f.name)?!1:(e.add(f.name),!0)}).map(function(f){return"uniform ".concat(f.type," ").concat(f.name,";")}).join(`
`),i=n.flatMap(function(f){return f.uniforms}).filter(function(f){return t.has(f.name)||e.has(f.name)?!1:(e.add(f.name),!0)}).map(function(f){return"uniform ".concat(f.type," ").concat(f.name,";")}).join(`
`),s=Zn(r,n),o=new Set,l=s.flatMap(function(f){return f.attributes}).filter(function(f){var p=f.name.replace(/^a_/,"");return o.has(p)?!1:(o.add(p),!0)}).map(function(f){var p=f.name.replace(/^a_/,""),_=f.size===1?"float":"vec".concat(f.size);return"out ".concat(_," v_").concat(p,";")}).join(`
`),u=Mt(Ze(s),{varPrefix:"layer",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),d=u.fetchCode,c=u.varyingAssignments,h=`#version 300 es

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
`).concat(dt,`
`).concat(Rt,`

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
`);return h}function Dd(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:!0,a=n.map(function(p,_){var m="layer_".concat(p.name),g=[].concat(ce(p.attributes.map(function(b){return"v_".concat(b.name.replace(/^a_/,""))})),ce(p.uniforms.map(function(b){return b.name}))).join(", ");return"  // Layer ".concat(_+1,": ").concat(p.name,`
  color = blendOver(color, `).concat(m,"(").concat(g,"));")}).join(`

`),i=new Set(["u_correctionRatio"]),s=new Set,o=r.flatMap(function(p){return p.uniforms}).filter(function(p){return i.has(p.name)||s.has(p.name)?!1:(s.add(p.name),!0)}).map(function(p){return"uniform ".concat(p.type," ").concat(p.name,";")}).join(`
`),l=n.flatMap(function(p){return p.uniforms}).filter(function(p){return i.has(p.name)||s.has(p.name)?!1:(s.add(p.name),!0)}).map(function(p){return"uniform ".concat(p.type," ").concat(p.name,";")}).join(`
`),u=new Set,d=Zn(r,n).flatMap(function(p){return p.attributes}).filter(function(p){var _=p.name.replace(/^a_/,"");return u.has(_)?!1:(u.add(_),!0)}).map(function(p){var _=p.name.replace(/^a_/,""),m=p.size===1?"float":"vec".concat(p.size);return"in ".concat(m," v_").concat(_,";")}).join(`
`),c=oa(r),h=hd(r,t),f=`#version 300 es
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
`).concat(n.map(function(p){return p.glsl}).join(`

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
`);return f}function Cd(r,n){var t=new Set;return t.add("u_matrix"),t.add("u_sizeRatio"),t.add("u_correctionRatio"),t.add("u_cameraAngle"),t.add("u_pickingPadding"),t.add("u_nodeDataTexture"),t.add("u_nodeDataTextureWidth"),t.add("u_layerAttributeTexture"),t.add("u_layerAttributeTextureWidth"),t.add("u_layerAttributeTexelsPerNode"),r.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),n.forEach(function(e){e.uniforms.forEach(function(a){return t.add(a.name)})}),Array.from(t)}function kd(r){var n=WebGL2RenderingContext,t=n.UNSIGNED_BYTE,e=n.FLOAT;return[{name:"a_nodeIndex",size:1,type:e},{name:"a_id",size:4,type:t,normalized:!0},{name:"a_opacity",size:1,type:e}]}function li(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=r.antialias,i=a===void 0?!0:a;return{vertexShader:Rd(n,t),fragmentShader:Dd(n,t,e,i),uniforms:Cd(n,t),attributes:kd()}}function Ho(r,n,t){var e=Vt(r,n),a=e.specs;return Object.keys(a).map(function(i){return"flat ".concat(t," ").concat(a[i].size===1?"float":"vec".concat(a[i].size)," v_").concat(i,";")}).join(`
`)}function Ld(r){var n,t,e=r.shapes,a=r.layers,i=r.shapeGlobalIds,s=Mt(Vt(e,a),{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),o=e.length===1?"float inradiusFactor = ".concat(Ie((n=e[0].inradiusFactor)!==null&&n!==void 0?n:1),";"):"float inradiusFactor = ".concat(Ie((t=e[0].inradiusFactor)!==null&&t!==void 0?t:1),`;
  switch (int(shapeId)) {
`).concat(e.map(function(u,d){var c,h=i?i[d]:d;return"    case ".concat(h,": inradiusFactor = ").concat(Ie((c=u.inradiusFactor)!==null&&c!==void 0?c:1),"; break;")}).join(`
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
`.concat(Ho(e,a,"out"),`

`).concat(dt,`
`).concat(Rt,`
`).concat($t,`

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

  `).concat(Wo,`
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
`);return l}function Pd(r){var n=r.shapes,t=r.layers,e=r.shapeGlobalIds,a=oa(n),i=gn(n).map(function(h){return"uniform ".concat(h.type," ").concat(h.name,";")}).join(`
`),s=function(f){return qn(f,"nodeUV","1.0")},o;if(n.length===1)o="float nodeSdfNormalized = ".concat(s(n[0]),";");else{var l=n.map(function(h,f){var p=e?e[f]:f;return"    case ".concat(p,": nodeSdfNormalized = ").concat(s(h),"; break;")}).join(`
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
`.concat(Ho(n,t,"in"),`

uniform float u_cameraAngle;
`).concat(i,`

layout(location = 0) out vec4 fragColor;
layout(location = 1) out vec4 fragPicking;

`).concat(a,`
`).concat(fd,`
`).concat(gd,`
`).concat(vd,`
`).concat(pd,`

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
`);return c}function Id(r){var n=["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"],t=$(gn(r)),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.includes(a.name)||n.push(a.name)}}catch(i){t.e(i)}finally{t.f()}return n}function Fd(r){return{vertexShader:Ld(r),fragmentShader:Pd(r),uniforms:Id(r.shapes)}}function Nd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=e.shapes,u=e.layers,d=e.getAttributeTexture,c=e.shapeGlobalIds;if(l.length===0)throw new Error("createBackdropProgram: at least one shape must be provided in 'shapes'");var h=(a=o.margin)!==null&&a!==void 0?a:5,f=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},p={shapes:l,layers:u,shapeGlobalIds:c},_=Fd(p),m=(function(g){function b(){var y;xe(this,b);for(var v=arguments.length,x=new Array(v),T=0;T<v;T++)x[T]=arguments[T];return y=Me(this,b,[].concat(x)),I(y,"totalBackdropCount",0),I(y,"bufferCapacity",0),y}return We(b,g),_e(b,[{key:"getDefinition",value:function(){var v=WebGL2RenderingContext,x=v.FLOAT,T=v.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:_.vertexShader,FRAGMENT_SHADER_SOURCE:_.fragmentShader,METHOD:T,UNIFORMS:_.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:x},{name:"a_labelWidth",size:1,type:x},{name:"a_labelHeight",size:1,type:x},{name:"a_textHeight",size:1,type:x},{name:"a_positionMode",size:1,type:x},{name:"a_labelAngle",size:1,type:x},{name:"a_backdropColor",size:4,type:x},{name:"a_backdropShadowColor",size:4,type:x},{name:"a_backdropShadowBlur",size:1,type:x},{name:"a_backdropPadding",size:1,type:x},{name:"a_backdropBorderColor",size:4,type:x},{name:"a_backdropExtra",size:4,type:x},{name:"a_labelBoxOffset",size:2,type:x}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:x}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processBackdrop",value:function(v,x){var T=this.floats,A=this.STRIDE,w=v*A;T[w++]=x.nodeIndex,T[w++]=x.labelWidth,T[w++]=x.labelHeight,T[w++]=x.textHeight,T[w++]=on[x.position],T[w++]=x.labelAngle,T[w++]=x.backdropColor[0],T[w++]=x.backdropColor[1],T[w++]=x.backdropColor[2],T[w++]=x.backdropColor[3],T[w++]=x.backdropShadowColor[0],T[w++]=x.backdropShadowColor[1],T[w++]=x.backdropShadowColor[2],T[w++]=x.backdropShadowColor[3],T[w++]=x.backdropShadowBlur,T[w++]=x.backdropPadding,T[w++]=x.backdropBorderColor[0],T[w++]=x.backdropBorderColor[1],T[w++]=x.backdropBorderColor[2],T[w++]=x.backdropBorderColor[3],T[w++]=x.backdropBorderWidth,T[w++]=x.backdropCornerRadius,T[w++]=x.backdropLabelPadding,T[w++]=x.backdropArea,T[w++]=x.labelBoxOffset[0],T[w++]=x.labelBoxOffset[1]}},{key:"setUniforms",value:function(v,x){var T=x.gl,A=x.uniformLocations;T.uniformMatrix3fv(A.u_matrix,!1,v.matrix),T.uniform1f(A.u_sizeRatio,v.sizeRatio),T.uniform1f(A.u_correctionRatio,v.correctionRatio),T.uniform1f(A.u_cameraAngle,v.cameraAngle),T.uniform2f(A.u_resolution,v.width*v.pixelRatio,v.height*v.pixelRatio),T.uniform1f(A.u_pixelRatio,v.pixelRatio),T.uniform1f(A.u_labelMargin,b.labelMargin),T.uniform1f(A.u_zoomLabelSizeRatio,1/f(v.zoomRatio)),T.uniform1f(A.u_labelPixelSnapping,v.labelPixelSnapping),T.uniform1i(A.u_nodeDataTexture,v.nodeDataTextureUnit),T.uniform1i(A.u_nodeDataTextureWidth,v.nodeDataTextureWidth),T.uniform1i(A.u_nodeFrameTexture,v.nodeFrameTextureUnit),T.uniform1i(A.u_nodeFrameTextureWidth,v.nodeFrameTextureWidth);var w=d();A.u_layerAttributeTexture&&w&&(w.bind(vt),T.uniform1i(A.u_layerAttributeTexture,vt),T.uniform1i(A.u_layerAttributeTextureWidth,w.getTextureWidth()),T.uniform1i(A.u_layerAttributeTexelsPerNode,w.getTexelsPerItem()));var R=$(gn(l)),D;try{for(R.s();!(D=R.n()).done;){var G=D.value;this.setTypedUniform(G,x)}}catch(k){R.e(k)}finally{R.f()}}},{key:"hasNothingToRender",value:function(){return this.totalBackdropCount===0}},{key:"drawWebGL",value:function(v,x){var T=x.gl;this.totalBackdropCount!==0&&(this.isInstanced?T.drawArraysInstanced(v,0,this.VERTICES,this.totalBackdropCount):T.drawArrays(v,0,this.totalBackdropCount*this.VERTICES))}},{key:"reallocate",value:function(v){this.totalBackdropCount=v,v>this.bufferCapacity&&(this.bufferCapacity=Math.max(v,Math.ceil(this.bufferCapacity*1.5)||10),ze(b,"reallocate",this)([this.bufferCapacity]))}}])})(mt);return I(m,"labelMargin",h),new m(r,n,t)}var $o=(function(r){function n(){var t;xe(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Me(this,n,[].concat(a)),I(t,"totalCharacterCount",0),I(t,"bufferCapacity",0),t}return We(n,r),_e(n,[{key:"processLabel",value:function(e,a,i){if(i.hidden||!i.text)return 0;for(var s=i.text,o=s.length,l=0;l<o;l++){var u=s[l];this.processCharacter(a+l,i,u,l)}return o}},{key:"hasNothingToRender",value:function(){return this.totalCharacterCount===0}},{key:"drawWebGL",value:function(e,a){var i=a.gl;this.totalCharacterCount!==0&&(this.isInstanced?i.drawArraysInstanced(e,0,this.VERTICES,this.totalCharacterCount):i.drawArrays(e,0,this.totalCharacterCount*this.VERTICES))}},{key:"reallocate",value:function(e){this.totalCharacterCount=e,e>this.bufferCapacity&&(this.bufferCapacity=Math.max(e,Math.ceil(this.bufferCapacity*1.5)||1e3),ze(n,"reallocate",this)([this.bufferCapacity]))}}])})(mt);function Gd(){var r=`#version 300 es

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

`.concat(dt,`
`).concat(Rt,`
`).concat($t,`
`).concat(Uo,`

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

  `).concat(Wo,`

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
`);return r}var zd=`#version 300 es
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
`;function Md(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:fn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=Gd(),c=(function(h){function f(){var p;xe(this,f);for(var _=arguments.length,m=new Array(_),g=0;g<_;g++)m[g]=arguments[g];return p=Me(this,f,[].concat(m)),I(p,"totalCount",0),I(p,"bufferCapacity",0),p}return We(f,h),_e(f,[{key:"getDefinition",value:function(){var _=WebGL2RenderingContext,m=_.FLOAT,g=_.UNSIGNED_BYTE,b=_.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:zd,METHOD:b,UNIFORMS:["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_pixelRatio","u_labelMargin","u_zoomLabelSizeRatio","u_labelPixelSnapping","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth"],ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:m},{name:"a_id",size:4,type:g,normalized:!0},{name:"a_color",size:4,type:g,normalized:!0},{name:"a_labelWidth",size:1,type:m},{name:"a_labelHeight",size:1,type:m},{name:"a_textHeight",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_labelAngle",size:1,type:m},{name:"a_padding",size:1,type:m}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:m}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"processLabelBackground",value:function(_,m){var g=this.floats,b=this.ints,y=_*this.STRIDE;g[y++]=m.nodeIndex,b[y++]=m.id,g[y++]=m.color,g[y++]=m.labelWidth,g[y++]=m.labelHeight,g[y++]=m.textHeight,g[y++]=m.positionMode,g[y++]=m.labelAngle,g[y++]=m.padding}},{key:"setUniforms",value:function(_,m){var g=m.gl,b=m.uniformLocations;g.uniformMatrix3fv(b.u_matrix,!1,_.matrix),g.uniform1f(b.u_sizeRatio,_.sizeRatio),g.uniform1f(b.u_correctionRatio,_.correctionRatio),g.uniform1f(b.u_cameraAngle,_.cameraAngle),g.uniform2f(b.u_resolution,_.width*_.pixelRatio,_.height*_.pixelRatio),g.uniform1f(b.u_pixelRatio,_.pixelRatio),g.uniform1f(b.u_labelMargin,f.labelMargin),g.uniform1f(b.u_zoomLabelSizeRatio,1/u(_.zoomRatio)),g.uniform1f(b.u_labelPixelSnapping,_.labelPixelSnapping),g.uniform1f(b.u_pickingPadding,_.labelPickingPadding),g.uniform1i(b.u_nodeDataTexture,_.nodeDataTextureUnit),g.uniform1i(b.u_nodeDataTextureWidth,_.nodeDataTextureWidth),g.uniform1i(b.u_nodeFrameTexture,_.nodeFrameTextureUnit),g.uniform1i(b.u_nodeFrameTextureWidth,_.nodeFrameTextureWidth)}},{key:"hasNothingToRender",value:function(){return this.totalCount===0}},{key:"drawWebGL",value:function(_,m){var g=m.gl;this.totalCount!==0&&g.drawArraysInstanced(g.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(_){this.totalCount=_,_>this.bufferCapacity&&(this.bufferCapacity=Math.max(_,Math.ceil(this.bufferCapacity*1.5)||10),ze(f,"reallocate",this)([this.bufferCapacity]))}}])})(mt);return I(c,"labelMargin",l),new c(r,n,t)}var it={fontSize:64,buffer:8,radius:24,cutoff:.25,maxTextureSize:2048,debounceTimeout:100},en=2,sn=1e20;function Wd(r,n,t,e,a){var i=r+a*4,s=document.createElement("canvas");s.width=i,s.height=i;var o=s.getContext("2d",{willReadFrequently:!0});return o.font="".concat(e," ").concat(t," ").concat(r,"px ").concat(n),o.textBaseline="alphabetic",o.textAlign="left",o.fillStyle="black",{ctx:o,canvasSize:i,gridOuter:new Float64Array(i*i),gridInner:new Float64Array(i*i),f:new Float64Array(i),z:new Float64Array(i+1),v:new Uint16Array(i)}}function Bd(r,n,t,e,a){var i=r.ctx,s=r.canvasSize,o=i.measureText(n),l=o.width,u=o.actualBoundingBoxAscent,d=o.actualBoundingBoxDescent,c=o.actualBoundingBoxLeft,h=o.actualBoundingBoxRight,f=Math.ceil(u),p=Math.ceil(c),_=Math.max(0,Math.min(s-t,Math.ceil(c)+Math.ceil(h))),m=Math.min(s-t,f+Math.ceil(d)),g=_+2*t,b=m+2*t,y=Math.max(g*b,0),v=new Uint8ClampedArray(y),x={data:v,width:g,height:b,glyphWidth:_,glyphHeight:m,glyphTop:f,glyphLeft:p,glyphAdvance:l};if(_===0||m===0)return x;var T=r.gridInner,A=r.gridOuter;i.clearRect(t,t,_,m),i.fillText(n,t+p,t+f);var w=i.getImageData(t,t,_,m);A.fill(sn,0,y),T.fill(0,0,y);for(var R=0;R<m;R++)for(var D=0;D<_;D++){var G=w.data[4*(R*_+D)+3]/255;if(G!==0){var k=(R+t)*g+D+t;if(G===1)A[k]=0,T[k]=sn;else{var S=.5-G;A[k]=S>0?S*S:0,T[k]=S<0?S*S:0}}}ui(A,0,0,g,b,g,r.f,r.v,r.z),ui(T,t,t,_,m,g,r.f,r.v,r.z);for(var N=0;N<y;N++){var z=Math.sqrt(A[N])-Math.sqrt(T[N]);v[N]=Math.round(255-255*(z/e+a))}return x}function ui(r,n,t,e,a,i,s,o,l){for(var u=n;u<n+e;u++)di(r,t*i+u,i,a,s,o,l);for(var d=t;d<t+a;d++)di(r,d*i+n,1,e,s,o,l)}function di(r,n,t,e,a,i,s){i[0]=0,s[0]=-sn,s[1]=sn,a[0]=r[n];for(var o=1,l=0,u=0;o<e;o++){a[o]=r[n+o*t];var d=o*o;do{var c=i[l];u=(a[o]-a[c]+d-c*c)/(o-c)/2}while(u<=s[l]&&--l>-1);l++,i[l]=o,s[l]=u,s[l+1]=sn}for(var h=0,f=0;h<e;h++){for(;s[f+1]<h;)f++;var p=i[f],_=h-p;r[n+h*t]=a[p]+_*_}}var Wt=(function(r){function n(){var t,e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};return xe(this,n),t=Me(this,n),I(t,"fonts",new Map),I(t,"textures",[]),I(t,"cursor",{x:0,y:0,rowHeight:0,atlasIndex:0}),I(t,"pendingGlyphs",[]),I(t,"debounceTimer",null),t.options=Y(Y({},it),e),t.canvas=document.createElement("canvas"),t.canvas.width=t.options.maxTextureSize,t.canvas.height=t.options.maxTextureSize,t.ctx=t.canvas.getContext("2d",{willReadFrequently:!0}),t.measureCanvas=document.createElement("canvas"),t.measureCtx=t.measureCanvas.getContext("2d"),t.textures.push(t.ctx.getImageData(0,0,1,1)),t}return We(n,r),_e(n,[{key:"getFontKey",value:function(e){return"".concat(e.family,"-").concat(e.weight,"-").concat(e.style)}},{key:"registerFont",value:function(e){var a=this.getFontKey(e);if(this.fonts.has(a))return a;var i=Wd(this.options.fontSize,e.family,e.weight,e.style,this.options.buffer);return this.fonts.set(a,{descriptor:e,generator:i,glyphs:new Map}),a}},{key:"ensureGlyphs",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered. Call registerFont() first.'));var s=!1,o=$(e),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=u.codePointAt(0);d!==void 0&&(i.glyphs.has(d)||(this.pendingGlyphs.push({fontKey:a,charCode:d}),s=!0))}}catch(c){o.e(c)}finally{o.f()}s&&this.scheduleTextureGeneration()}},{key:"measureText",value:function(e,a){var i=this.fonts.get(a);if(!i)throw new Error('Font "'.concat(a,'" is not registered.'));var s=i.descriptor,o=s.family,l=s.weight,u=s.style;return this.measureCtx.font="".concat(u," ").concat(l," ").concat(this.options.fontSize,"px ").concat(o),this.measureCtx.measureText(e).width}},{key:"getGlyph",value:function(e,a){var i=this.fonts.get(a);if(i)return i.glyphs.get(e)}},{key:"getTextures",value:function(){return this.textures}},{key:"getFontCount",value:function(){return this.fonts.size}},{key:"getGlyphCount",value:function(){var e=0,a=$(this.fonts.values()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;e+=s.glyphs.size}}catch(o){a.e(o)}finally{a.f()}return e}},{key:"hasPendingGlyphs",value:function(){return this.pendingGlyphs.length>0}},{key:"flush",value:function(){this.debounceTimer&&(clearTimeout(this.debounceTimer),this.debounceTimer=null),this.generateTextures()}},{key:"destroy",value:function(){this.debounceTimer&&clearTimeout(this.debounceTimer),this.fonts.clear(),this.textures=[],this.pendingGlyphs=[],this.removeAllListeners()}},{key:"scheduleTextureGeneration",value:function(){var e=this;this.debounceTimer===null&&(this.options.debounceTimeout===null?this.generateTextures():this.debounceTimer=setTimeout(function(){e.debounceTimer=null,e.generateTextures()},this.options.debounceTimeout))}},{key:"generateTextures",value:function(){if(this.pendingGlyphs.length!==0){var e=this.options,a=e.maxTextureSize,i=e.buffer,s=e.radius,o=e.cutoff,l=$(this.pendingGlyphs),u;try{for(l.s();!(u=l.n()).done;){var d=u.value,c=d.fontKey,h=d.charCode,f=this.fonts.get(c);if(!(!f||f.glyphs.has(h))){var p=String.fromCodePoint(h),_=Bd(f.generator,p,i,s,o),m=_.width,g=_.height;this.cursor.x+m+en>a&&(this.cursor.x=0,this.cursor.y+=this.cursor.rowHeight+en,this.cursor.rowHeight=0),this.cursor.y+g+en>a&&(this.finalizeCurrentTexture(),this.cursor={x:0,y:0,rowHeight:0,atlasIndex:this.cursor.atlasIndex+1},this.ctx.clearRect(0,0,a,a));for(var b=_.data,y=new Uint8ClampedArray(m*g*4),v=0;v<b.length;v++){var x=v*4;y[x]=255,y[x+1]=255,y[x+2]=255,y[x+3]=b[v]}var T=new ImageData(y,m,g);this.ctx.putImageData(T,this.cursor.x,this.cursor.y);var A={charCode:h,width:_.glyphWidth,height:_.glyphHeight,bearingX:-_.glyphLeft-i,bearingY:_.glyphTop+i,advance:_.glyphAdvance,atlasX:this.cursor.x,atlasY:this.cursor.y,atlasWidth:m,atlasHeight:g,atlasIndex:this.cursor.atlasIndex};f.glyphs.set(h,A),this.cursor.x+=m+en,this.cursor.rowHeight=Math.max(this.cursor.rowHeight,g)}}}catch(w){l.e(w)}finally{l.f()}this.finalizeCurrentTexture(),this.pendingGlyphs=[],this.emit(n.ATLAS_UPDATED_EVENT,{textures:this.textures,glyphCount:this.getGlyphCount()})}}},{key:"finalizeCurrentTexture",value:function(){var e=this.options.maxTextureSize,a=this.cursor.y>0||this.cursor.rowHeight>0,i=Math.min(e,Math.max(this.cursor.x,a?e:1)),s=Math.min(e,this.cursor.y+this.cursor.rowHeight+en),o=this.ctx.getImageData(0,0,i,s);this.cursor.atlasIndex>=this.textures.length?this.textures.push(o):this.textures[this.cursor.atlasIndex]=o}}])})($r.EventEmitter);I(Wt,"ATLAS_UPDATED_EVENT","atlasUpdated");var Od=it.fontSize;function Ud(){var r=`  // -------------------------------------------------------------------------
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
const float ATLAS_FONT_SIZE = `.concat(Ie(Od),`;

// ============================================================================
// Helper Functions
// ============================================================================

`).concat(dt,`
`).concat(Rt,`
`).concat($t,`
`).concat(Oo,`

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
`);return n}function jd(){var r=`#version 300 es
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
`;return r}function Hd(){return["u_matrix","u_sizeRatio","u_correctionRatio","u_cameraAngle","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_pixelRatio","u_nodeDataTexture","u_nodeDataTextureWidth","u_nodeFrameTexture","u_nodeFrameTextureWidth","u_zoomLabelSizeRatio","u_labelPixelSnapping"]}function $d(){return{vertexShader:Ud(),fragmentShader:jd(),uniforms:Hd()}}function Vd(r,n,t,e){var a,i,s=e.label,o=s===void 0?{}:s,l=(a=o.margin)!==null&&a!==void 0?a:fn,u=(i=o.zoomToLabelSizeRatioFunction)!==null&&i!==void 0?i:function(){return 1},d=$d(),c=(function(h){function f(p,_,m){var g,b,y,v;if(xe(this,f),v=Me(this,f,[p,_,m]),I(v,"atlasTexture",null),I(v,"atlasNeedsUpdate",!1),I(v,"labelGlyphCache",new Map),v.atlasFontSize=it.fontSize*Ir(),v.atlasManager=new Wt({fontSize:v.atlasFontSize}),v.gamma=.025,v.sdfBuffer=it.cutoff,v.atlasTexture=p.createTexture(),!v.atlasTexture)throw new Error("NodeLabelProgram: failed to create atlas texture");p.bindTexture(p.TEXTURE_2D,v.atlasTexture),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_S,p.CLAMP_TO_EDGE),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_WRAP_T,p.CLAMP_TO_EDGE),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_MIN_FILTER,p.LINEAR),p.texParameteri(p.TEXTURE_2D,p.TEXTURE_MAG_FILTER,p.LINEAR),p.bindTexture(p.TEXTURE_2D,null),v.atlasManager.on(Wt.ATLAS_UPDATED_EVENT,function(){v.atlasNeedsUpdate=!0});var x={family:((g=o.font)===null||g===void 0?void 0:g.family)||"sans-serif",weight:((b=o.font)===null||b===void 0?void 0:b.weight)||"normal",style:((y=o.font)===null||y===void 0?void 0:y.style)||"normal"};return v.defaultFontKey=v.atlasManager.registerFont(x),v}return We(f,h),_e(f,[{key:"getDefinition",value:function(){var _=WebGL2RenderingContext,m=_.FLOAT,g=_.UNSIGNED_BYTE,b=_.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:d.vertexShader,FRAGMENT_SHADER_SOURCE:d.fragmentShader,METHOD:b,UNIFORMS:d.uniforms,ATTRIBUTES:[{name:"a_nodeIndex",size:1,type:m},{name:"a_charOffset",size:2,type:m},{name:"a_charSize",size:2,type:m},{name:"a_texCoords",size:4,type:m},{name:"a_color",size:4,type:g,normalized:!0},{name:"a_margin",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_labelWidth",size:1,type:m},{name:"a_labelHeight",size:1,type:m},{name:"a_verticalCenter",size:1,type:m},{name:"a_textHeight",size:1,type:m},{name:"a_labelAngle",size:1,type:m}],CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:m}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(_,m){if(m.hidden||!m.text){this.labelGlyphCache.delete(_);return}var g=m.text,b=m.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(g,b);var y=[],v=[],x=0,T=0,A=0,w=$(g),R;try{for(w.s();!(R=w.n()).done;){var D=R.value,G=D.codePointAt(0);if(G===void 0){y.push(void 0),v.push(x);continue}var k=this.atlasManager.getGlyph(G,b);y.push(k),v.push(x),k&&(x+=k.advance,T=Math.max(T,k.bearingY),A=Math.max(A,k.atlasHeight-k.bearingY))}}catch(S){w.e(S)}finally{w.f()}this.labelGlyphCache.set(_,{glyphs:y,xOffsets:v,totalWidth:x,totalHeight:T+A,verticalCenterOffset:(T-A)/2})}},{key:"processCharacter",value:function(_,m,g,b){var y=this.floats,v=this.STRIDE,x=_*v,T=this.labelGlyphCache.get(m.parentKey);if(!T||!T.glyphs[b]){for(var A=0;A<v;A++)y[x+A]=0;return}var w=T.glyphs[b],R=T.xOffsets[b],D=m.size/this.atlasFontSize,G=at(m.color),k=x;y[k++]=m.nodeIndex,y[k++]=(R+w.bearingX)*D,y[k++]=-w.bearingY*D,y[k++]=w.atlasWidth*D,y[k++]=w.atlasHeight*D,y[k++]=w.atlasX,y[k++]=w.atlasY,y[k++]=w.atlasWidth,y[k++]=w.atlasHeight,y[k++]=G,y[k++]=m.margin,y[k++]=on[m.position],y[k++]=T.totalWidth*D,y[k++]=m.size,y[k++]=T.verticalCenterOffset*D,y[k++]=T.totalHeight*D,y[k++]=m.labelAngle}},{key:"processLabel",value:function(_,m,g){return this.prepareLabelGlyphs(_,g),ze(f,"processLabel",this)([_,m,g])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var _=this.normalProgram.gl,m=this.atlasManager.getTextures();if(m.length!==0){var g=m[0];_.bindTexture(_.TEXTURE_2D,this.atlasTexture),_.texImage2D(_.TEXTURE_2D,0,_.RGBA,g.width,g.height,0,_.RGBA,_.UNSIGNED_BYTE,g.data),_.bindTexture(_.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(_,m){var g=m.gl,b=m.uniformLocations;g.uniformMatrix3fv(b.u_matrix,!1,_.matrix),g.uniform1f(b.u_sizeRatio,_.sizeRatio),g.uniform1f(b.u_correctionRatio,_.correctionRatio),g.uniform1f(b.u_cameraAngle,_.cameraAngle),g.uniform2f(b.u_resolution,_.width*_.pixelRatio,_.height*_.pixelRatio);var y=this.atlasManager.getTextures();y.length>0?g.uniform2f(b.u_atlasSize,y[0].width,y[0].height):g.uniform2f(b.u_atlasSize,1,1),g.activeTexture(g.TEXTURE0),g.bindTexture(g.TEXTURE_2D,this.atlasTexture),g.uniform1i(b.u_atlas,0),b.u_nodeDataTexture!==void 0&&g.uniform1i(b.u_nodeDataTexture,_.nodeDataTextureUnit),b.u_nodeDataTextureWidth!==void 0&&g.uniform1i(b.u_nodeDataTextureWidth,_.nodeDataTextureWidth),g.uniform1i(b.u_nodeFrameTexture,_.nodeFrameTextureUnit),g.uniform1i(b.u_nodeFrameTextureWidth,_.nodeFrameTextureWidth),g.uniform1f(b.u_gamma,this.gamma),g.uniform1f(b.u_sdfBuffer,this.sdfBuffer),g.uniform1f(b.u_pixelRatio,_.pixelRatio),g.uniform1f(b.u_zoomLabelSizeRatio,1/f.zoomToLabelSizeRatioFunction(_.zoomRatio)),g.uniform1f(b.u_labelPixelSnapping,_.labelPixelSnapping)}},{key:"renderProgram",value:function(_,m){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),ze(f,"renderProgram",this)([_,m])}},{key:"registerFont",value:function(_){var m=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",g=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:_,weight:m,style:g})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"measureLabel",value:function(_,m,g){var b=g||this.defaultFontKey;this.atlasManager.ensureGlyphs(_,b),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var y=0,v=0,x=0,T=$(_),A;try{for(T.s();!(A=T.n()).done;){var w=A.value,R=w.codePointAt(0);if(R!==void 0){var D=this.atlasManager.getGlyph(R,b);D&&(y+=D.advance,v=Math.max(v,D.bearingY),x=Math.max(x,D.atlasHeight-D.bearingY))}}}catch(k){T.e(k)}finally{T.f()}var G=m/this.atlasFontSize;return{width:y*G,height:m,textHeight:(v+x)*G}}},{key:"ensureGlyphsReady",value:function(_,m){var g=m||this.defaultFontKey,b=$(_),y;try{for(b.s();!(y=b.n()).done;){var v=y.value;this.atlasManager.ensureGlyphs(v,g)}}catch(x){b.e(x)}finally{b.f()}this.atlasManager.flush()}},{key:"kill",value:function(){var _=this.normalProgram.gl;this.atlasTexture&&(_.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),ze(f,"kill",this)([])}}])})($o);return I(c,"labelMargin",l),I(c,"zoomToLabelSizeRatioFunction",u),new c(r,n,t)}var qd=`#version 300 es
precision highp float;

in float v_edgeDist;

// R32F target: only the .r channel is stored.
out vec4 fragColor;

void main() {
  fragColor = vec4(v_edgeDist, 0.0, 0.0, 0.0);
}
`;function Xd(r,n,t){var e=oa(r),a=gn(r).map(function(p){return"uniform ".concat(p.type," ").concat(p.name,";")}).join(`
`),i=bd(r,t),s=i.code,o=i.multiShape,l=Vt(r,n),u=Object.keys(l.specs).map(function(p){return"float v_".concat(p,";")}).join(`
`),d=Mt(l,{varPrefix:"nodeAttr",baseTexelExpr:"nodeIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments,f=`#version 300 es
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

`).concat(dt,`
`).concat(Rt,`
`).concat(e,`
`).concat(s,`
`).concat(Oo,`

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
`);return f}var Vo=(function(){function r(n,t){xe(this,r),I(this,"uniformLocations",{});var e=t.shapes,a=t.layers,i=t.shapeGlobalIds;if(e.length===0)throw new Error("NodeLabelFramePass: at least one shape must be provided");this.gl=n,this.shapeUniforms=gn(e),this.hasAttributeData=Object.keys(Vt(e,a).offsets).length>0,this.vertexShader=ra(n,Xd(e,a,i)),this.fragmentShader=aa(n,qd),this.program=ia(n,[this.vertexShader,this.fragmentShader]);var s=["u_cameraAngle","u_nodeDataTexture","u_nodeDataTextureWidth","u_frameTextureWidth","u_frameTextureHeight","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode"].concat(ce(this.shapeUniforms.map(function(g){return g.name}))),o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;this.uniformLocations[u]=n.getUniformLocation(this.program,u)}}catch(g){o.e(g)}finally{o.f()}var d=r.FLOATS_PER_POINT*4;this.vao=n.createVertexArray(),this.buffer=n.createBuffer(),n.bindVertexArray(this.vao),n.bindBuffer(n.ARRAY_BUFFER,this.buffer);var c=$([["a_nodeIndex",0],["a_positionMode",4],["a_labelAngle",8]]),h;try{for(c.s();!(h=c.n()).done;){var f=De(h.value,2),p=f[0],_=f[1],m=n.getAttribLocation(this.program,p);m>=0&&(n.enableVertexAttribArray(m),n.vertexAttribPointer(m,1,n.FLOAT,!1,d,_))}}catch(g){c.e(g)}finally{c.f()}n.bindVertexArray(null)}return _e(r,[{key:"run",value:function(t,e,a,i,s){if(e!==0){var o=this.gl;o.useProgram(this.program),o.bindVertexArray(this.vao),o.bindBuffer(o.ARRAY_BUFFER,this.buffer),o.bufferData(o.ARRAY_BUFFER,t.subarray(0,e*r.FLOATS_PER_POINT),o.DYNAMIC_DRAW);var l=this.uniformLocations;o.uniform1f(l.u_cameraAngle,i.cameraAngle),o.uniform1i(l.u_nodeDataTexture,i.nodeDataTextureUnit),o.uniform1i(l.u_nodeDataTextureWidth,i.nodeDataTextureWidth),o.uniform1f(l.u_frameTextureWidth,a.getTextureWidth()),o.uniform1f(l.u_frameTextureHeight,a.getTextureHeight()),this.hasAttributeData&&s&&(s.bind(vt),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,vt),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.shapeUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;ua(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}a.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,e),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteBuffer(this.buffer),t.deleteVertexArray(this.vao)}}])})();I(Vo,"FLOATS_PER_POINT",3);function Yd(r,n,t,e,a){var i,s=e.label,o=s===void 0?{}:s,l=e.shapes;if(l.length===0)throw new Error("createNodeProgram: at least one shape must be provided in 'shapes'");var u={},d=[],c;l.forEach(function(A,w){var R=ud(A);w===0&&(c=R),u[A.name]=w,d[w]=In(R)});var h=ce(e.layers),f=li({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:a}),p=Vd(r,null,t,{label:o}),_=Nd(r,null,t,{shapes:l,layers:h,getAttributeTexture:function(){return T.getAttributeTexture()},label:o,shapeGlobalIds:l.length>1?d:void 0}),m=Md(r,n,t,{label:o}),g=e.labelAttachments&&Object.keys(e.labelAttachments).length>0?Ad(r,null,t,{label:o}):null,b=new Vo(r,{shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0}),y=Zn(l,h),v=Ze(y),x=(i=(function(A){function w(R,D,G){var k;xe(this,w),k=Me(this,w,[R,D,G]),I(k,"layerLifecycles",new Map),I(k,"layersNeedingRegeneration",new Set),I(k,"attrDescriptors",[]),k._pickingBuffer=D;var S=x.layerTextures.get(R);S||(S=new Xn(R,v),x.layerTextures.set(R,S)),k.layerAttributeTexture=S;var N=x.textureRefCounts.get(R)||0;x.textureRefCounts.set(R,N+1),k.packedAttributeData=new Float32Array(v.floatsPerItem),h.forEach(function(P,E){if(P.lifecycle){var L={gl:R,renderer:{refresh:function(){return G.refresh()}},getUniformLocation:function(V){return R.getUniformLocation(k.normalProgram.program,V)},requestShaderRegeneration:function(){k.layersNeedingRegeneration.add(E)},requestRefresh:function(){G.refresh()}},F=P.lifecycle(L);k.layerLifecycles.set(E,F)}}),k.layerLifecycles.forEach(function(P){var E;(E=P.init)===null||E===void 0||E.call(P)});var z=new Map;return k.layerLifecycles.forEach(function(P,E){P.getAttributeData&&z.set(E,P)}),k.attrDescriptors=Yn(y,v,z),k}return We(w,A),_e(w,[{key:"getDefinition",value:function(){var D=WebGL2RenderingContext,G=D.FLOAT,k=D.TRIANGLE_STRIP;return{VERTICES:4,VERTEX_SHADER_SOURCE:f.vertexShader,FRAGMENT_SHADER_SOURCE:f.fragmentShader,METHOD:k,UNIFORMS:f.uniforms,ATTRIBUTES:f.attributes,CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:G}],CONSTANT_DATA:[[-1,-1],[1,-1],[-1,1],[1,1]]}}},{key:"maybeRegenerateShaders",value:function(){var D=this;if(this.layersNeedingRegeneration.size!==0){h=h.map(function(E,L){if(D.layersNeedingRegeneration.has(L)){var F=D.layerLifecycles.get(L);if(F!=null&&F.regenerate){var M=F.regenerate();return Y(Y({},M),{},{lifecycle:E.lifecycle})}}return E}),this.layersNeedingRegeneration.clear(),f=li({shapes:l,layers:h,shapeGlobalIds:l.length>1?d:void 0,antialias:this.renderer.getSetting("antialiasNodes")});var G=this.normalProgram.gl,k=this.normalProgram,S=k.program,N=k.buffer,z=k.vertexShader,P=k.fragmentShader;G.deleteProgram(S),G.deleteBuffer(N),G.deleteShader(z),G.deleteShader(P),this.normalProgram=this.getProgramInfo("normal",G,f.vertexShader,f.fragmentShader,this._pickingBuffer)}}},{key:"getAttributeTexture",value:function(){return this.layerAttributeTexture}},{key:"uploadLayerTexture",value:function(){this.layerAttributeTexture.upload()}},{key:"process",value:function(D,G,k,S){var N=G*this.STRIDE;if(k.visibility==="hidden"){for(var z=N+this.STRIDE;N<z;N++)this.floats[N]=0;this.floats[G*this.STRIDE]=jo;return}this.processVisibleItem(Mn(D),N,k,S)}},{key:"processVisibleItem",value:function(D,G,k,S){var N,z=this.floats,P=this.ints;if(z[G++]=S,P[G++]=D,z[G++]=(N=k.opacity)!==null&&N!==void 0?N:1,v.floatsPerItem!==0){var E=this.packedAttributeData;Kn(this.attrDescriptors,k,E,k.color,this.layerLifecycles,0),this.layerAttributeTexture.updateAllAttributesAtRow(S,E)}}},{key:"setUniforms",value:function(D,G){var k=this,S=G.gl,N=G.uniformLocations;N.u_matrix&&S.uniformMatrix3fv(N.u_matrix,!1,D.matrix),N.u_sizeRatio&&S.uniform1f(N.u_sizeRatio,D.sizeRatio),N.u_correctionRatio&&S.uniform1f(N.u_correctionRatio,D.correctionRatio),N.u_pickingPadding&&S.uniform1f(N.u_pickingPadding,D.nodePickingPadding),N.u_cameraAngle&&S.uniform1f(N.u_cameraAngle,D.cameraAngle),N.u_nodeDataTexture&&S.uniform1i(N.u_nodeDataTexture,D.nodeDataTextureUnit),N.u_nodeDataTextureWidth&&S.uniform1i(N.u_nodeDataTextureWidth,D.nodeDataTextureWidth),N.u_layerAttributeTexture&&(this.layerAttributeTexture.bind(vt),S.uniform1i(N.u_layerAttributeTexture,vt)),N.u_layerAttributeTextureWidth&&S.uniform1i(N.u_layerAttributeTextureWidth,this.layerAttributeTexture.getTextureWidth()),N.u_layerAttributeTexelsPerNode&&S.uniform1i(N.u_layerAttributeTexelsPerNode,this.layerAttributeTexture.getTexelsPerItem()),l.forEach(function(z){z.uniforms.forEach(function(P){k.setTypedUniform(P,G)})}),h.forEach(function(z){z.uniforms.forEach(function(P){k.setTypedUniform(P,G)})})}},{key:"render",value:function(D,G,k){this.maybeRegenerateShaders(),ze(w,"render",this)([D,G,k])}},{key:"renderProgram",value:function(D,G){var k=G.gl,S=G.program;k.useProgram(S),G===this.normalProgram&&this.layerLifecycles.forEach(function(N){var z;(z=N.beforeRender)===null||z===void 0||z.call(N)}),ze(w,"renderProgram",this)([D,G])}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(k){var S;(S=k.kill)===null||S===void 0||S.call(k)}),this.layerLifecycles.clear();var D=this.normalProgram.gl,G=(x.textureRefCounts.get(D)||1)-1;G<=0?(this.layerAttributeTexture.kill(),x.layerTextures.delete(D),x.textureRefCounts.delete(D)):x.textureRefCounts.set(D,G),ze(w,"kill",this)([])}}])})(mt),I(i,"layerTextures",new WeakMap),I(i,"textureRefCounts",new WeakMap),i),T=new x(r,null,t);return{nodeProgram:T,labelProgram:p,backdropProgram:_,labelBackgroundProgram:m,attachmentProgram:g,framePass:b,shapeSlug:c,shapeNameToIndex:l.length>1?u:void 0,shapeGlobalIds:l.length>1?d:void 0}}var pt=6;function vn(r){var n=r.offsets,t=r.specs,e=r.floatsPerItem,a=Object.keys(n);if(a.length===0||e===0)return{uniformDeclarations:"",uniformNames:[],vertexVaryingDeclarations:"",fragmentVaryingDeclarations:"",fetchCode:"",varyingAssignments:""};var i=`
uniform sampler2D u_edgeAttributeTexture;
uniform int u_edgeAttributeTextureWidth;
uniform int u_edgeAttributeTexelsPerEdge;`,s=["u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"],o=a.map(function(f){var p=t[f].size===1?"float":"vec".concat(t[f].size);return"".concat(p," v_").concat(f,";")}),l=o.map(function(f){return"out ".concat(f)}).join(`
`),u=o.map(function(f){return"in ".concat(f)}).join(`
`),d=Mt(r,{varPrefix:"attr",baseTexelExpr:"edgeIdx * u_edgeAttributeTexelsPerEdge",textureWidthUniform:"u_edgeAttributeTextureWidth",textureSamplerUniform:"u_edgeAttributeTexture"}),c=d.fetchCode,h=d.varyingAssignments;return{uniformDeclarations:i,uniformNames:s,vertexVaryingDeclarations:l,fragmentVaryingDeclarations:u,fetchCode:c,varyingAssignments:h}}function Kd(r){return`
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
`)}function Zd(r){return`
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
`)}function qo(r){return`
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
`)}function Qd(r){return`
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
`)}function Jd(r){return`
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
`)}function ec(r){return`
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
`)}function tc(r){return`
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
`)}function En(r,n){var t=new RegExp("\\b(float|vec[234]|void|int|bool)\\s+".concat(n,"\\s*\\("));return t.test(r)}function Xo(r,n){var t=[];return En(n,"path_".concat(r,"_length"))||t.push(Qd(r)),En(n,"path_".concat(r,"_closest_t"))||t.push(Jd(r)),En(n,"path_".concat(r,"_distance"))||t.push(ec(r)),En(n,"path_".concat(r,"_t_at_distance"))||t.push(tc(r)),t.length>0?`
// ============================================================================
// Auto-generated fallback functions (path only provided position)
// ============================================================================
`.concat(t.join(`
`)):""}function Yo(r){var n,t,e,a=r.paths,i=r.layers,s=(n=r.extremities)!==null&&n!==void 0?n:[];if(a.length===0)throw new Error("At least one path is required in 'paths'");if(i.length===0)throw new Error("At least one layer is required in 'layers'");var o=(t=r.defaultHead)!==null&&t!==void 0?t:"none",l=(e=r.defaultTail)!==null&&e!==void 0?e:"none";return{paths:a,extremities:s,layers:i,path:a[0],layer:i[0],defaultHead:o,defaultTail:l}}var Ko=WebGL2RenderingContext,ln=Ko.FLOAT,ci=Ko.UNSIGNED_BYTE;function nc(r,n,t){var e=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"]),a=new Set(e);return r.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),n.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),t.forEach(function(i){return i.uniforms.forEach(function(s){return a.add(s.name)})}),Array.from(a)}function ca(r){var n=new Set,t=[],e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;n.has(i.name)||(n.add(i.name),t.push("// Path: ".concat(i.name)),t.push(i.glsl),t.push(qo(i.name)),t.push(Xo(i.name,i.glsl)))}}catch(s){e.e(s)}finally{e.f()}return t.join(`

`)}function rc(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push("// Extremity: ".concat(a.name)),n.push(a.glsl)}}catch(i){t.e(i)}finally{t.f()}return n.join(`

`)}var ac=[{queryName:"queryPathPosition",pathFunc:"position",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathTangent",pathFunc:"tangent",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathNormal",pathFunc:"normal",returnType:"vec2",params:"float t, vec2 source, vec2 target",args:"t, source, target"},{queryName:"queryPathLength",pathFunc:"length",returnType:"float",params:"vec2 source, vec2 target",args:"source, target"},{queryName:"queryPathClosestT",pathFunc:"closest_t",returnType:"float",params:"vec2 p, vec2 source, vec2 target",args:"p, source, target"}];function ic(r,n){var t=n.queryName,e=n.pathFunc,a=n.returnType,i=n.params,s=n.args;if(r.length===1)return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
}`);var o=r.map(function(l,u){return"    case ".concat(u,": return path_").concat(l.name,"_").concat(e,"(").concat(s,");")}).join(`
`);return"".concat(a," ").concat(t,"(int pathId, ").concat(i,`) {
  switch (pathId) {
`).concat(o,`
    default: return path_`).concat(r[0].name,"_").concat(e,"(").concat(s,`);
  }
}`)}function ha(r){return ac.map(function(n){return ic(r,n)}).join(`

`)}function oc(r){if(r.length===1)return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  return extremity_`.concat(r[0].name,`(uv, lengthRatio, widthRatio);
}`);var n=r.map(function(t,e){return"    case ".concat(e,": return extremity_").concat(t.name,"(uv, lengthRatio, widthRatio);")}).join(`
`);return`float queryExtremitySDF(int extremityId, vec2 uv, float lengthRatio, float widthRatio) {
  switch (extremityId) {
`.concat(n,`
    default: return extremity_`).concat(r[0].name,`(uv, lengthRatio, widthRatio);
  }
}`)}function sc(r){var n=[],t=$(r),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;n.push(Kd(a.name)),n.push(Zd(a.name))}}catch(o){t.e(o)}finally{t.f()}if(r.length===1)n.push(`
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

`)}function lc(r,n,t,e,a){var i=Ze([].concat(ce(r),ce(t))),s=vn(i),o=Vt(e,a),l=Object.keys(o.offsets),u=function(A){var w=o.specs[A].size;return w===1?"float":"vec".concat(w)},d=l.map(function(T){return"".concat(u(T)," v_source_").concat(T,`;
`).concat(u(T)," v_target_").concat(T,";")}).join(`
`),c=Mt(o,{varPrefix:"srcNodeAttr",baseTexelExpr:"srcIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_source_"}),h=Mt(o,{varPrefix:"tgtNodeAttr",baseTexelExpr:"tgtIdx * u_layerAttributeTexelsPerNode",textureWidthUniform:"u_layerAttributeTextureWidth",textureSamplerUniform:"u_layerAttributeTexture",outputPrefix:"v_target_"}),f=l.map(function(T){return"".concat(u(T)," g_").concat(T,";")}).join(`
`),p=l.map(function(T){return"  g_".concat(T," = v_source_").concat(T,";")}).join(`
`),_=l.map(function(T){return"  g_".concat(T," = v_target_").concat(T,";")}).join(`
`),m=new Set,g=[],b=function(A){m.has(A.name)||(m.add(A.name),g.push("uniform ".concat(A.type," ").concat(A.name,";")))};r.forEach(function(T){return T.uniforms.forEach(b)}),n.forEach(function(T){return T.uniforms.forEach(b)});var y=n.map(function(T){return Ie(T.widthFactor)}).join(", "),v=Math.max.apply(Math,ce(r.map(function(T){return T.minBodyLengthRatio||0}))),x=`#version 300 es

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
const float EXTREMITY_WIDTH_FACTORS[`).concat(n.length,"] = float[](").concat(y,`);

// Node-data fetch helpers (geometry texel + rotation-flags texel)
`).concat(dt,`
`).concat(Rt,`

// Shape SDFs for node boundary clamping
`).concat(dd(),`
`).concat(cd(new Set(l)),`

// Path functions
`).concat(ca(r),`
`).concat(ha(r),`
`).concat(sc(r),`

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
  float minBodyLengthRatio = `).concat(Ie(v),`;

  // Thickness in WebGL units (needed to compute clamping margin and extremity lengths)
  float pixelsThickness = max(a_thickness, u_minEdgeThickness * u_sizeRatio);
  float webGLThickness = pixelsThickness * u_correctionRatio / u_sizeRatio;

  // SDF clamping: find where the edge body meets the node boundaries. Always
  // searched (ungated) so labels get a true boundary clamp; the body re-applies
  // its extremity gating in-shader.
`).concat(p,`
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
`).concat(p,`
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
`);return x}var wn=0,hi=1,An=2;function uc(r,n,t){var e=[];t&&(e.push([wn,0,-1],[wn,0,1]),e.push([wn,1,-1],[wn,1,1]));for(var a=0;a<=r;a++){var i=a/r;e.push([hi,i,-1],[hi,i,1])}return n&&(e.push([An,0,-1],[An,0,1]),e.push([An,1,-1],[An,1,1])),{data:e,attributes:[{name:"a_zone",size:1,type:ln},{name:"a_zoneT",size:1,type:ln},{name:"a_side",size:1,type:ln}],verticesPerEdge:e.length}}function dc(r,n,t,e){var a=Ze([].concat(ce(r),ce(t))),i=vn(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding","u_nodeDataTexture"]),o=new Set,l=[],u=function(g){!s.has(g.name)&&!o.has(g.name)&&(o.add(g.name),l.push("uniform ".concat(g.type," ").concat(g.name,";")))};r.forEach(function(m){return m.uniforms.forEach(u)}),n.forEach(function(m){return m.uniforms.forEach(u)}),t.forEach(function(m){return m.uniforms.forEach(u)});var d=e.map(function(m){var g=m.size===1?"float":"vec".concat(m.size);return"in ".concat(g," ").concat(m.name,";")}).join(`
`),c=n.map(function(m){return Ie(m.widthFactor)}).join(", "),h=Math.max.apply(Math,ce(r.map(function(m){return m.minBodyLengthRatio||0}))),f=t.some(function(m){return m.needsNodeColors}),p=r.some(function(m){return m.needsNodeSize}),_=`#version 300 es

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
`).concat(p?`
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
`).concat(ca(r),`

// Path selector functions
`).concat(ha(r),`

// Node-data fetch helper (geometry texel of the two-texel node stride)
`).concat(dt,`
`).concat(f?md:"",`
// Per-edge clamp from the frame-pass (tStart, tEnd, straightenFactor, pathLength)
`).concat($t,`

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
`).concat(p?`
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
  float minBodyLengthRatio = `).concat(Ie(h),`;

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
`);return _}function cc(r,n,t,e){var a=Ze([].concat(ce(r),ce(t))),i=vn(a),s=new Set(["u_matrix","u_sizeRatio","u_correctionRatio","u_zoomRatio","u_pixelRatio","u_cameraAngle","u_minEdgeThickness","u_pickingPadding"]),o=new Set,l=[],u=function(b){!s.has(b.name)&&!o.has(b.name)&&(o.add(b.name),l.push("uniform ".concat(b.type," ").concat(b.name,";")))};r.forEach(function(g){return g.uniforms.forEach(u)}),n.forEach(function(g){return g.uniforms.forEach(u)}),t.forEach(function(g){return g.uniforms.forEach(u)});var d=n.map(function(g){var b;return Ie((b=g.baseRatio)!==null&&b!==void 0?b:.5)}).join(", "),c=function(b){var y,v;return n.length>1?"EXTREMITY_BASE_RATIOS[".concat(b,"]"):Ie((y=(v=n[0])===null||v===void 0?void 0:v.baseRatio)!==null&&y!==void 0?y:.5)},h=n.some(function(g){return gt(g.length)?!0:g.length>0}),f=t.some(function(g){return g.needsNodeColors}),p=r.some(function(g){return g.needsNodeSize}),_=t.map(function(g,b){return"  // Layer ".concat(b+1,": ").concat(g.name,`
  color = blendOver(color, layer_`).concat(g.name,"(context));")}).join(`

`),m=`#version 300 es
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
`.concat(p?`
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
`).concat(ca(r),`

// Path selector functions
`).concat(ha(r),`

// All extremity functions
`).concat(rc(n),`

// Extremity SDF selector (shared pool for head/tail)
`).concat(oc(n),`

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
`);return m}function hc(r,n,t){var e=gt(n.length)?!0:n.length>0,a=gt(t.length)?!0:t.length>0;if(r.generateConstantData){var i=r.generateConstantData();return{data:i.data,attributes:i.attributes,verticesPerEdge:i.verticesPerEdge}}return uc(r.segments,e,a)}function fi(r){var n,t=Yo(r),e=t.paths,a=t.extremities,i=t.layers,s=(n=r.antialias)!==null&&n!==void 0?n:!0,o=new Map,l=new Map,u=new Map,d=$(e),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,f=$(a),p;try{for(f.s();!(p=f.n()).done;){var _=p.value,m=$(a),g;try{for(m.s();!(g=m.n()).done;){var b=g.value,y="".concat(h.name,":").concat(_.name,":").concat(b.name),v=hc(h,_,b);o.set(y,v.verticesPerEdge),l.set(y,v.data);var x=$(v.attributes),T;try{for(x.s();!(T=x.n()).done;){var A=T.value;u.has(A.name)||u.set(A.name,A)}}catch(q){x.e(q)}finally{x.f()}}}catch(q){m.e(q)}finally{m.f()}}}catch(q){f.e(q)}finally{f.f()}}}catch(q){d.e(q)}finally{d.f()}var w=Array.from(u.values()),R={};w.forEach(function(q,W){R[q.name]=W});var D=0,G="",k=$(o),S;try{for(k.s();!(S=k.n()).done;){var N=De(S.value,2),z=N[0],P=N[1];P>D&&(D=P,G=z)}}catch(q){k.e(q)}finally{k.f()}var E=l.get(G)||[],L=G.split(":"),F=De(L,1),M=F[0],V=e.find(function(q){return q.name===M}),H=[];V!=null&&V.generateConstantData?H=V.generateConstantData().attributes:H=[{name:"a_zone"},{name:"a_zoneT"},{name:"a_side"}];var U=E.map(function(q){var W=new Array(w.length).fill(0);return H.forEach(function(ee,ne){var le=R[ee.name];le!==void 0&&ne<q.length&&(W[le]=q[ne])}),W});return{vertexShader:dc(e,a,i,w),fragmentShader:cc(e,a,i,s),uniforms:nc(e,a,i),attributes:fc(),verticesPerEdge:D,constantData:U,constantAttributes:w,vertexCountsPerCombination:o,constantDataPerCombination:l}}function fc(r,n,t){return[{name:"a_edgeIndex",size:1,type:ln},{name:"a_color",size:4,type:ci,normalized:!0},{name:"a_id",size:4,type:ci,normalized:!0},{name:"a_opacity",size:1,type:ln}]}var gc=`#version 300 es
precision highp float;

in vec4 v_clamp;

// RGBA32F target: stores (tStart, tEnd, straightenFactor, pathLength).
out vec4 fragColor;

void main() {
  fragColor = v_clamp;
}
`,vc=(function(){function r(n,t){xe(this,r),I(this,"uniformLocations",{});var e=t.paths,a=t.extremities,i=t.layers,s=t.nodeShapes,o=t.nodeLayers;this.gl=n,this.hasAttributeData=Ze([].concat(ce(e),ce(i))).floatsPerItem>0,this.hasNodeAttributeData=Object.keys(Vt(s,o).offsets).length>0,this.vertexShader=ra(n,lc(e,a,i,s,o)),this.fragmentShader=aa(n,gc),this.program=ia(n,[this.vertexShader,this.fragmentShader]);var l=new Set;this.customUniforms=[];for(var u=0,d=[].concat(ce(e),ce(a));u<d.length;u++){var c=d[u],h=$(c.uniforms),f;try{for(h.s();!(f=h.n()).done;){var p=f.value;l.has(p.name)||(l.add(p.name),this.customUniforms.push(p))}}catch(y){h.e(y)}finally{h.f()}}var _=["u_sizeRatio","u_correctionRatio","u_cameraAngle","u_minEdgeThickness","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge","u_layerAttributeTexture","u_layerAttributeTextureWidth","u_layerAttributeTexelsPerNode","u_frameTextureWidth","u_frameTextureHeight"].concat(ce(this.customUniforms.map(function(y){return y.name}))),m=$(_),g;try{for(m.s();!(g=m.n()).done;){var b=g.value;this.uniformLocations[b]=n.getUniformLocation(this.program,b)}}catch(y){m.e(y)}finally{m.f()}this.vao=n.createVertexArray()}return _e(r,[{key:"run",value:function(t,e,a,i,s){if(a!==0){var o=this.gl,l=this.uniformLocations;o.useProgram(this.program),o.bindVertexArray(this.vao),l.u_sizeRatio&&o.uniform1f(l.u_sizeRatio,t.sizeRatio),l.u_correctionRatio&&o.uniform1f(l.u_correctionRatio,t.correctionRatio),l.u_cameraAngle&&o.uniform1f(l.u_cameraAngle,t.cameraAngle),l.u_minEdgeThickness&&o.uniform1f(l.u_minEdgeThickness,t.minEdgeThickness),l.u_nodeDataTexture&&o.uniform1i(l.u_nodeDataTexture,t.nodeDataTextureUnit),l.u_nodeDataTextureWidth&&o.uniform1i(l.u_nodeDataTextureWidth,t.nodeDataTextureWidth),l.u_edgeDataTexture&&o.uniform1i(l.u_edgeDataTexture,t.edgeDataTextureUnit),l.u_edgeDataTextureWidth&&o.uniform1i(l.u_edgeDataTextureWidth,t.edgeDataTextureWidth),l.u_frameTextureWidth&&o.uniform1f(l.u_frameTextureWidth,e.getTextureWidth()),l.u_frameTextureHeight&&o.uniform1f(l.u_frameTextureHeight,e.getTextureHeight()),this.hasAttributeData&&i&&(i.bind(pt),l.u_edgeAttributeTexture&&o.uniform1i(l.u_edgeAttributeTexture,pt),l.u_edgeAttributeTextureWidth&&o.uniform1i(l.u_edgeAttributeTextureWidth,i.getTextureWidth()),l.u_edgeAttributeTexelsPerEdge&&o.uniform1i(l.u_edgeAttributeTexelsPerEdge,i.getTexelsPerItem())),this.hasNodeAttributeData&&s&&(s.bind(vt),l.u_layerAttributeTexture&&o.uniform1i(l.u_layerAttributeTexture,vt),l.u_layerAttributeTextureWidth&&o.uniform1i(l.u_layerAttributeTextureWidth,s.getTextureWidth()),l.u_layerAttributeTexelsPerNode&&o.uniform1i(l.u_layerAttributeTexelsPerNode,s.getTexelsPerItem()));var u=$(this.customUniforms),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;ua(o,this.uniformLocations[c.name],c)}}catch(h){u.e(h)}finally{u.f()}e.bindAsRenderTarget(),o.disable(o.BLEND),o.disable(o.DEPTH_TEST),o.drawArrays(o.POINTS,0,a),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindVertexArray(null)}}},{key:"kill",value:function(){var t=this.gl;t.deleteProgram(this.program),t.deleteShader(this.vertexShader),t.deleteShader(this.fragmentShader),t.deleteVertexArray(this.vao)}}])})();function tn(r,n,t,e,a,i){if(r.length===1)return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
}`);var s=r.map(function(o,l){return"    case ".concat(l,": return path_").concat(o.name,"_").concat(t,"(").concat(i,");")}).join(`
`);return"".concat(e," ").concat(n,"(int pathId, ").concat(a,`) {
  switch (pathId) {
`).concat(s,`
    default: return path_`).concat(r[0].name,"_").concat(t,"(").concat(i,`);
  }
}`)}var pc=`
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
`;function mc(r,n){var t=Ie(r),e=Ie(n);return`
float computeEdgeLabelAlpha(float bodyLength, float textWidthWebGL) {
  float ratio = textWidthWebGL > 0.0001 ? min(bodyLength / textWidthWebGL, 1.0) : 1.0;
  if (ratio < `.concat(t,`) return 0.0;
  if (ratio < `).concat(e,") return (ratio - ").concat(t,") / (").concat(e," - ").concat(t,`);
  return 1.0;
}
`)}var bc=`
float computeEdgeLabelScreenDir(int pathId, float t, vec2 source, vec2 target, mat3 matrix) {
  vec2 tangent = queryPathTangent(pathId, t, source, target);
  return (matrix * vec3(tangent, 0.0)).x < 0.0 ? -1.0 : 1.0;
}
`,yc=`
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
`;function Zo(r){var n=r.paths,t=r.minVisibilityThreshold,e=r.fullVisibilityThreshold,a=n.some(function(o){return o.hasSharpCorners}),i=n.map(function(o){return"// --- Path: ".concat(o.name,` ---
`).concat(o.glsl,`

// Tangent/normal functions: analytical if provided, otherwise numerical
`).concat(o.analyticalTangentGlsl||qo(o.name),`

// Auto-generated fallbacks for any missing path functions
`).concat(Xo(o.name,o.glsl),`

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

`.concat(dt,`
`).concat($t,`

// ============================================================================
// Path Functions (one block per path)
// ============================================================================

`).concat(i,`

// ============================================================================
// Path Query Selectors (dispatch by pathId)
// ============================================================================

`).concat(tn(n,"queryPathPosition","position","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(tn(n,"queryPathTangent","tangent","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(tn(n,"queryPathNormal","normal","vec2","float t, vec2 source, vec2 target","t, source, target"),`

`).concat(tn(n,"queryPathLength","length","float","vec2 source, vec2 target","source, target"),`

`).concat(tn(n,"queryPathTAtDistance","t_at_distance","float","float dist, vec2 source, vec2 target","dist, source, target"),`

`).concat(s,`

// ============================================================================
// Shared helpers (body bounds, alpha ramp, screen direction, perpendicular offset)
// ============================================================================

`).concat(pc,`
`).concat(mc(t,e),`
`).concat(bc,`
`).concat(yc,`
`)}var xc=it.fontSize,_c=new Map,Qo=24,gi=(Qo+1)*2;function Tc(r){var n=r.paths,t=r.fontSizeMode,e=r.headLengthRatio,a=r.tailLengthRatio,i=r.minVisibilityThreshold,s=r.fullVisibilityThreshold,o=r.keepUpright,l=t==="scaled",u=Ht(),d=Ze([].concat(ce(n),[u])),c=vn(d),h=`#version 300 es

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

const float ATLAS_FONT_SIZE = `).concat(Ie(xc),`;
const float HEAD_RATIO = `).concat(Ie(e),`;
const float TAIL_RATIO = `).concat(Ie(a),`;
const int RIBBON_SEGMENTS = `).concat(Qo,`;

// Path attribute varyings (declared as plain locals since this shader has no FS inputs for them)
`).concat(c.vertexVaryingDeclarations.replace(/out /g,""),`

// Node size variables used by some path functions (self-loops, etc.)
float v_sourceNodeSize;
float v_targetNodeSize;

// Shared preamble: shape SDFs, path functions + selectors, clamp, helpers.
`).concat(Zo({paths:n,minVisibilityThreshold:i,fullVisibilityThreshold:s}),`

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
`);return h}var Sc=`#version 300 es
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
`;function Ec(r,n,t,e){var a=e.shaderConfig,i=a.paths,s=a.fontSizeMode;if(i.length===0)throw new Error("createEdgeLabelBackgroundProgram: shaderConfig must declare at least one path");var o=Ht(),l=Ze([].concat(ce(i),[o])),u=Yn([].concat(ce(i),[o]),l),d=Tc(a),c=(function(h){function f(p,_,m){var g;return xe(this,f),g=Me(this,f,[p,_,m]),I(g,"totalCount",0),I(g,"bufferCapacity",0),I(g,"edgeAttributeTexture",null),g.edgeAttributeTexture=new Xn(p,l),g.packedAttributeData=new Float32Array(l.floatsPerItem),g}return We(f,h),_e(f,[{key:"getDefinition",value:function(){for(var _=WebGL2RenderingContext,m=_.FLOAT,g=_.UNSIGNED_BYTE,b=_.TRIANGLE_STRIP,y=[],v=0;v<gi;v++)y.push([v]);var x=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_resolution","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth"];return s==="scaled"&&x.push("u_zoomSizeRatio"),l.floatsPerItem>0&&x.push("u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"),{VERTICES:gi,VERTEX_SHADER_SOURCE:d,FRAGMENT_SHADER_SOURCE:Sc,METHOD:b,UNIFORMS:x,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:m},{name:"a_edgeAttrIndex",size:1,type:m},{name:"a_baseFontSize",size:1,type:m},{name:"a_totalTextWidth",size:1,type:m},{name:"a_positionMode",size:1,type:m},{name:"a_margin",size:1,type:m},{name:"a_padding",size:1,type:m},{name:"a_color",size:4,type:g,normalized:!0},{name:"a_id",size:4,type:g,normalized:!0}],CONSTANT_ATTRIBUTES:[{name:"a_vertexIndex",size:1,type:m}],CONSTANT_DATA:y}}},{key:"processEdgeLabelBackground",value:function(_,m,g){var b=0;if(this.edgeAttributeTexture&&l.floatsPerItem>0){b=this.edgeAttributeTexture.allocate(m);var y=this.packedAttributeData;Kn(u,g.edgeAttributes,y,"",_c,0),this.edgeAttributeTexture.updateAllAttributes(m,y)}var v=this.floats,x=this.ints,T=_*this.STRIDE;v[T++]=g.edgeIndex,v[T++]=b,v[T++]=g.baseFontSize,v[T++]=g.totalTextWidth,v[T++]=g.positionMode,v[T++]=g.margin,v[T++]=g.padding,v[T++]=g.color,x[T++]=g.id}},{key:"setUniforms",value:function(_,m){var g=m.gl,b=m.uniformLocations;if(g.uniformMatrix3fv(b.u_matrix,!1,_.matrix),g.uniform1f(b.u_sizeRatio,_.sizeRatio),g.uniform1f(b.u_correctionRatio,_.correctionRatio),g.uniform1f(b.u_pixelRatio,_.pixelRatio),g.uniform1f(b.u_cameraAngle,_.cameraAngle),g.uniform2f(b.u_resolution,_.width,_.height),b.u_nodeDataTexture!==void 0&&g.uniform1i(b.u_nodeDataTexture,_.nodeDataTextureUnit),b.u_nodeDataTextureWidth!==void 0&&g.uniform1i(b.u_nodeDataTextureWidth,_.nodeDataTextureWidth),b.u_edgeDataTexture!==void 0&&g.uniform1i(b.u_edgeDataTexture,_.edgeDataTextureUnit),b.u_edgeDataTextureWidth!==void 0&&g.uniform1i(b.u_edgeDataTextureWidth,_.edgeDataTextureWidth),b.u_edgeFrameTexture!==void 0&&g.uniform1i(b.u_edgeFrameTexture,_.edgeFrameTextureUnit),b.u_edgeFrameTextureWidth!==void 0&&g.uniform1i(b.u_edgeFrameTextureWidth,_.edgeFrameTextureWidth),s==="scaled"&&b.u_zoomSizeRatio!==void 0){var y=this.renderer.getSetting("zoomToSizeRatioFunction");g.uniform1f(b.u_zoomSizeRatio,1/y(_.zoomRatio))}this.edgeAttributeTexture&&l.floatsPerItem>0&&b.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(pt),g.uniform1i(b.u_edgeAttributeTexture,pt),g.uniform1i(b.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),g.uniform1i(b.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()))}},{key:"renderProgram",value:function(_,m){this.edgeAttributeTexture&&l.floatsPerItem>0&&this.edgeAttributeTexture.upload(),ze(f,"renderProgram",this)([_,m])}},{key:"kill",value:function(){this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),ze(f,"kill",this)([])}},{key:"drawWebGL",value:function(_,m){var g=m.gl;this.totalCount!==0&&g.drawArraysInstanced(g.TRIANGLE_STRIP,0,this.VERTICES,this.totalCount)}},{key:"reallocate",value:function(_){this.totalCount=_,_>this.bufferCapacity&&(this.bufferCapacity=Math.max(_,Math.ceil(this.bufferCapacity*1.5)||10),ze(f,"reallocate",this)([this.bufferCapacity]))}}])})(mt);return new c(r,n,t)}function Jo(r){var n,t,e,a,i,s;return{paths:r.paths,headLengthRatio:(n=r.headLengthRatio)!==null&&n!==void 0?n:0,tailLengthRatio:(t=r.tailLengthRatio)!==null&&t!==void 0?t:0,fontSizeMode:(e=r.fontSizeMode)!==null&&e!==void 0?e:"fixed",minVisibilityThreshold:(a=r.minVisibilityThreshold)!==null&&a!==void 0?a:.7,fullVisibilityThreshold:(i=r.fullVisibilityThreshold)!==null&&i!==void 0?i:.8,keepUpright:(s=r.keepUpright)!==null&&s!==void 0?s:!0}}var wc=it.fontSize,Ac=17/64;function Rc(r){var n=r.paths,t=r.hasBorder,e=t===void 0?!1:t,a=r.fontSizeMode,i=a===void 0?"fixed":a,s=r.minVisibilityThreshold,o=s===void 0?.5:s,l=r.fullVisibilityThreshold,u=l===void 0?.6:l,d=r.keepUpright,c=d===void 0?!0:d,h=i==="scaled",f=n.some(function(b){return b.hasSharpCorners}),p=Ht(),_=Ze([].concat(ce(n),[p])),m=vn(_),g=`#version 300 es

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
`).concat(m.uniformDeclarations,`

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
const float ATLAS_FONT_SIZE = `).concat(Ie(wc),`;  // Base font size used in SDF atlas
const float VERTICAL_CENTER_RATIO = `).concat(Ie(Ac),`;  // Baseline to visual center ratio

// ============================================================================
// Path Attribute Variables (set in main, used by path functions)
// ============================================================================
// Path attributes are fetched from the edge attribute texture and stored in
// variables with v_ prefix (e.g., v_curvature) for path functions to access.
`).concat(m.vertexVaryingDeclarations.replace(/out /g,""),`

// Node size variables (set in main, used by some path functions like loops).
// These mirror the v_sourceNodeSize / v_targetNodeSize varyings in generator.ts,
// but are plain floats here since the label shader is vertex-only.
float v_sourceNodeSize;
float v_targetNodeSize;

// Shared preamble: shape SDFs, path functions + selectors, clamp, helpers.
`).concat(Zo({paths:n,minVisibilityThreshold:o,fullVisibilityThreshold:u}),`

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
`).concat(m.fetchCode,`
`).concat(m.varyingAssignments,`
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
`);return g}function Dc(){var r=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},n=r.hasBorder,t=n===void 0?!1:n,e=`#version 300 es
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
`);return e}function Cc(r){var n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:!1,t=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"fixed",e=["u_matrix","u_sizeRatio","u_correctionRatio","u_pixelRatio","u_cameraAngle","u_sdfBufferPixels","u_resolution","u_atlasSize","u_atlas","u_gamma","u_sdfBuffer","u_nodeDataTexture","u_nodeDataTextureWidth","u_edgeDataTexture","u_edgeDataTextureWidth","u_edgeFrameTexture","u_edgeFrameTextureWidth","u_edgeAttributeTexture","u_edgeAttributeTextureWidth","u_edgeAttributeTexelsPerEdge"];t==="scaled"&&e.push("u_zoomSizeRatio"),n&&e.push("u_borderWidth");var a=$(r),i;try{for(a.s();!(i=a.n()).done;){var s=i.value,o=$(s.uniforms),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;e.includes(u.name)||e.push(u.name)}}catch(d){o.e(d)}finally{o.f()}}}catch(d){a.e(d)}finally{a.f()}return e}function kc(r){var n=r.hasBorder,t=n===void 0?!1:n,e=r.fontSizeMode,a=e===void 0?"fixed":e;return{vertexShader:Rc(r),fragmentShader:Dc({hasBorder:t}),uniforms:Cc(r.paths,t,a)}}var Lc=new Map;function Pc(r){switch(r){case"over":return 0;case"above":return 1;case"below":return 2;case"auto":return 3;default:return 0}}function Ic(r,n,t,e){var a=e.color,i=e.margin,s=e.textBorder,o=Jo(e),l=o.paths,u=o.fontSizeMode,d=o.minVisibilityThreshold,c=o.fullVisibilityThreshold,h=o.keepUpright,f=!!s,p=kc({paths:l,hasBorder:f,fontSizeMode:u,minVisibilityThreshold:d,fullVisibilityThreshold:c,keepUpright:h}),_=(function(m){function g(b,y,v){var x;xe(this,g),x=Me(this,g,[b,y,v]),I(x,"atlasTexture",null),I(x,"atlasNeedsUpdate",!1),I(x,"refreshTimeout",null),I(x,"labelGlyphCache",new Map),I(x,"edgeAttributeTexture",null);var T=Ht();if(x.attributeLayout=Ze([].concat(ce(l),[T])),x.attrDescriptors=Yn([].concat(ce(l),[T]),x.attributeLayout),x.edgeAttributeTexture=new Xn(b,x.attributeLayout),x.packedAttributeData=new Float32Array(x.attributeLayout.floatsPerItem),x.atlasManager=new Wt,x.gamma=.025,x.sdfBuffer=it.cutoff,x.atlasTexture=b.createTexture(),!x.atlasTexture)throw new Error("EdgeLabelProgram: failed to create atlas texture");b.bindTexture(b.TEXTURE_2D,x.atlasTexture),b.texParameteri(b.TEXTURE_2D,b.TEXTURE_WRAP_S,b.CLAMP_TO_EDGE),b.texParameteri(b.TEXTURE_2D,b.TEXTURE_WRAP_T,b.CLAMP_TO_EDGE),b.texParameteri(b.TEXTURE_2D,b.TEXTURE_MIN_FILTER,b.LINEAR),b.texParameteri(b.TEXTURE_2D,b.TEXTURE_MAG_FILTER,b.LINEAR),b.bindTexture(b.TEXTURE_2D,null),x.atlasManager.on(Wt.ATLAS_UPDATED_EVENT,function(){x.atlasNeedsUpdate=!0,x.refreshTimeout!==null&&clearTimeout(x.refreshTimeout),x.refreshTimeout=setTimeout(function(){x.refreshTimeout=null,x.renderer.refresh()},0)});var A={family:"sans-serif",weight:"normal",style:"normal"};return x.defaultFontKey=x.atlasManager.registerFont(A),x}return We(g,m),_e(g,[{key:"getDefinition",value:function(){var y=WebGL2RenderingContext,v=y.FLOAT,x=y.UNSIGNED_BYTE,T=y.TRIANGLE_STRIP,A=new Set,w=[],R=$(l),D;try{for(R.s();!(D=R.n()).done;){var G=D.value,k=$(G.attributes),S;try{for(k.s();!(S=k.n()).done;){var N=S.value,z=N.name.startsWith("a_")?N.name:"a_".concat(N.name);A.has(z)||(A.add(z),w.push({name:z,size:N.size,type:N.type}))}}catch(P){k.e(P)}finally{k.f()}}}catch(P){R.e(P)}finally{R.f()}return{VERTICES:4,VERTEX_SHADER_SOURCE:p.vertexShader,FRAGMENT_SHADER_SOURCE:p.fragmentShader,METHOD:T,UNIFORMS:p.uniforms,ATTRIBUTES:[{name:"a_edgeIndex",size:1,type:v},{name:"a_edgeAttrIndex",size:1,type:v},{name:"a_baseFontSize",size:1,type:v},{name:"a_charMetrics",size:4,type:v},{name:"a_charDims",size:4,type:v},{name:"a_texCoords",size:4,type:v},{name:"a_labelParams",size:2,type:v},{name:"a_color",size:4,type:x,normalized:!0}].concat(ce(f?[{name:"a_borderColor",size:4,type:x,normalized:!0}]:[]),ce(w.filter(function(P){return!["a_curvature","curvature"].includes(P.name)}))),CONSTANT_ATTRIBUTES:[{name:"a_quadCorner",size:2,type:v}],CONSTANT_DATA:[[0,0],[1,0],[0,1],[1,1]]}}},{key:"prepareLabelGlyphs",value:function(y,v){if(v.hidden||!v.text){this.labelGlyphCache.delete(y);return}var x=v.text,T=v.fontKey||this.defaultFontKey;this.atlasManager.ensureGlyphs(x,T);var A=[],w=[],R=0,D=$(x),G;try{for(D.s();!(G=D.n()).done;){var k=G.value,S=k.codePointAt(0);if(S===void 0){A.push(void 0),w.push(R);continue}var N=this.atlasManager.getGlyph(S,T);A.push(N),w.push(R),N&&(R+=N.advance)}}catch(z){D.e(z)}finally{D.f()}this.labelGlyphCache.set(y,{glyphs:A,xOffsets:w,totalWidth:R})}},{key:"processCharacter",value:function(y,v,x,T){var A,w,R,D=this.floats,G=this.STRIDE,k=y*G,S=this.labelGlyphCache.get(v.parentKey);if(!S||!S.glyphs[T]){for(var N=0;N<G;N++)D[k+N]=0;return}var z=S.glyphs[T],P=S.xOffsets[T],E=g.labelColor,L=E&&Ee(E)==="object"&&"color"in E&&E.color?E.color:v.color,F=at(L),M=k;D[M++]=v.edgeIndex,D[M++]=(A=(w=this.edgeAttributeTexture)===null||w===void 0?void 0:w.getIndex(v.parentKey))!==null&&A!==void 0?A:0,D[M++]=v.size,D[M++]=P,D[M++]=z.advance,D[M++]=S.totalWidth,D[M++]=Pc(v.position),D[M++]=z.atlasWidth,D[M++]=z.atlasHeight,D[M++]=z.bearingX,D[M++]=-z.bearingY,D[M++]=z.atlasX,D[M++]=z.atlasY,D[M++]=z.atlasWidth,D[M++]=z.atlasHeight;var V=(R=g.labelMargin)!==null&&R!==void 0?R:v.margin;if(D[M++]=V,D[M++]=0,D[M++]=F,f&&s){var H;typeof s.color=="string"?H=s.color:H=s.color.color||"#ffffff",D[M++]=at(H)}var U=new Set,q=$(l),W;try{for(q.s();!(W=q.n()).done;){var ee=W.value,ne=$(ee.attributes),le;try{for(ne.s();!(le=ne.n()).done;){var ge=le.value,oe=ge.name.startsWith("a_")?ge.name.slice(2):ge.name;if(oe!=="curvature"&&!U.has(oe)){U.add(oe);for(var te=0;te<ge.size;te++)D[M++]=0}}}catch(se){ne.e(se)}finally{ne.f()}}}catch(se){q.e(se)}finally{q.f()}}},{key:"processEdgeLabel",value:function(y,v,x){if(this.prepareLabelGlyphs(y,x),this.edgeAttributeTexture&&!x.hidden&&x.text){this.edgeAttributeTexture.allocate(y);var T=this.packedAttributeData;Kn(this.attrDescriptors,x.edgeAttributes,T,"",Lc,0),this.edgeAttributeTexture.updateAllAttributes(y,T)}return ze(g,"processLabel",this)([y,v,x])}},{key:"updateAtlasTexture",value:function(){if(this.atlasNeedsUpdate){var y=this.normalProgram.gl,v=this.atlasManager.getTextures();if(v.length!==0){var x=v[0];y.bindTexture(y.TEXTURE_2D,this.atlasTexture),y.texImage2D(y.TEXTURE_2D,0,y.RGBA,x.width,x.height,0,y.RGBA,y.UNSIGNED_BYTE,x.data),y.bindTexture(y.TEXTURE_2D,null),this.atlasNeedsUpdate=!1}}}},{key:"setUniforms",value:function(y,v){var x=v.gl,T=v.uniformLocations,A=this.atlasManager.getTextures(),w=A.length>0?[A[0].width,A[0].height]:[1,1];if(x.uniformMatrix3fv(T.u_matrix,!1,y.matrix),x.uniform1f(T.u_sizeRatio,y.sizeRatio),x.uniform1f(T.u_correctionRatio,y.correctionRatio),x.uniform1f(T.u_pixelRatio,y.pixelRatio),x.uniform1f(T.u_cameraAngle,y.cameraAngle),x.uniform1f(T.u_sdfBufferPixels,it.buffer),x.uniform2f(T.u_resolution,y.width,y.height),x.uniform2f(T.u_atlasSize,w[0],w[1]),x.uniform1f(T.u_gamma,this.gamma),x.uniform1f(T.u_sdfBuffer,this.sdfBuffer),x.activeTexture(x.TEXTURE0),x.bindTexture(x.TEXTURE_2D,this.atlasTexture),x.uniform1i(T.u_atlas,0),T.u_nodeDataTexture!==void 0&&x.uniform1i(T.u_nodeDataTexture,y.nodeDataTextureUnit),T.u_nodeDataTextureWidth!==void 0&&x.uniform1i(T.u_nodeDataTextureWidth,y.nodeDataTextureWidth),T.u_edgeDataTexture!==void 0&&x.uniform1i(T.u_edgeDataTexture,y.edgeDataTextureUnit),T.u_edgeDataTextureWidth!==void 0&&x.uniform1i(T.u_edgeDataTextureWidth,y.edgeDataTextureWidth),T.u_edgeFrameTexture!==void 0&&x.uniform1i(T.u_edgeFrameTexture,y.edgeFrameTextureUnit),T.u_edgeFrameTextureWidth!==void 0&&x.uniform1i(T.u_edgeFrameTextureWidth,y.edgeFrameTextureWidth),f&&s&&T.u_borderWidth!==void 0){var R=s.width/it.buffer*this.sdfBuffer;x.uniform1f(T.u_borderWidth,R)}if(this.edgeAttributeTexture&&T.u_edgeAttributeTexture!==void 0&&(this.edgeAttributeTexture.bind(pt),x.uniform1i(T.u_edgeAttributeTexture,pt),x.uniform1i(T.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),x.uniform1i(T.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem())),u==="scaled"&&T.u_zoomSizeRatio!==void 0){var D=this.renderer.getSetting("zoomToSizeRatioFunction"),G=1/D(y.zoomRatio);x.uniform1f(T.u_zoomSizeRatio,G)}}},{key:"renderProgram",value:function(y,v){this.updateAtlasTexture(),this.atlasManager.hasPendingGlyphs()&&(this.atlasManager.flush(),this.updateAtlasTexture()),this.edgeAttributeTexture&&this.edgeAttributeTexture.upload(),ze(g,"renderProgram",this)([y,v])}},{key:"registerFont",value:function(y){var v=arguments.length>1&&arguments[1]!==void 0?arguments[1]:"normal",x=arguments.length>2&&arguments[2]!==void 0?arguments[2]:"normal";return this.atlasManager.registerFont({family:y,weight:v,style:x})}},{key:"getAtlasManager",value:function(){return this.atlasManager}},{key:"ensureGlyphsReady",value:function(y,v){var x=v||this.defaultFontKey,T=$(y),A;try{for(T.s();!(A=T.n()).done;){var w=A.value;this.atlasManager.ensureGlyphs(w,x)}}catch(R){T.e(R)}finally{T.f()}this.atlasManager.flush()}},{key:"measureLabelAtlasWidth",value:function(y,v){var x=v||this.defaultFontKey;this.atlasManager.ensureGlyphs(y,x),this.atlasManager.hasPendingGlyphs()&&this.atlasManager.flush();var T=0,A=$(y),w;try{for(A.s();!(w=A.n()).done;){var R=w.value,D=R.codePointAt(0);if(D!==void 0){var G=this.atlasManager.getGlyph(D,x);G&&(T+=G.advance)}}}catch(k){A.e(k)}finally{A.f()}return T}},{key:"measureLabel",value:function(y,v,x){var T=this.measureLabelAtlasWidth(y,x),A=v/it.fontSize;return{width:T*A,height:v,textHeight:v}}},{key:"kill",value:function(){var y=this.normalProgram.gl;this.refreshTimeout!==null&&(clearTimeout(this.refreshTimeout),this.refreshTimeout=null),this.atlasTexture&&(y.deleteTexture(this.atlasTexture),this.atlasTexture=null),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),this.atlasManager.destroy(),this.labelGlyphCache.clear(),ze(g,"kill",this)([])}}])})($o);return I(_,"labelColor",a),I(_,"labelMargin",i),new _(r,n,t)}function Fc(){var r=`
// No extremity - always returns positive (outside)
float extremity_none(vec2 uv, float lengthRatio, float widthRatio) {
  return 1.0;
}
`;return{name:"none",glsl:r,length:0,widthFactor:1,margin:0,uniforms:[],attributes:[]}}function Nc(r,n,t,e,a,i,s){var o,l,u=Yo(e),d=u.paths,c=u.layers,h=u.defaultHead,f=u.defaultTail,p=[Fc()].concat(ce(u.extremities)),_={},m={};d.forEach(function(k,S){return _[k.name]=S}),p.forEach(function(k,S){return m[k.name]=S});var g=(o=m[h])!==null&&o!==void 0?o:0,b=(l=m[f])!==null&&l!==void 0?l:0,y=null,v=Ze([].concat(ce(d),ce(c))),x=(function(k){function S(N,z,P){var E;xe(this,S),y||(y=fi({paths:d,extremities:p,layers:c,antialias:a})),E=Me(this,S,[N,z,P]),I(E,"layerLifecycles",new Map),I(E,"needsShaderRegeneration",!1),I(E,"edgeAttributeTexture",null),I(E,"layout",v),I(E,"attrDescriptors",[]),I(E,"lifecycleIndexOffset",d.length),E._pickingBuffer=z,E.edgeAttributeTexture=new Xn(N,E.layout),E.packedAttributeData=new Float32Array(E.layout.floatsPerItem),c.forEach(function(F,M){if(F.lifecycle){var V={gl:N,renderer:{refresh:function(){return P.refresh()}},getUniformLocation:function(U){return N.getUniformLocation(E.normalProgram.program,U)},requestShaderRegeneration:function(){E.needsShaderRegeneration=!0},requestRefresh:function(){P.refresh()}};E.layerLifecycles.set(M,F.lifecycle(V))}}),E.layerLifecycles.forEach(function(F){var M;return(M=F.init)===null||M===void 0?void 0:M.call(F)});var L=new Map;return E.layerLifecycles.forEach(function(F,M){F.getAttributeData&&L.set(d.length+M,F)}),E.attrDescriptors=Yn([].concat(ce(d),ce(c)),E.layout,L),E}return We(S,k),_e(S,[{key:"getAttributeTexture",value:function(){return this.edgeAttributeTexture}},{key:"resolveEdgeIds",value:function(z,P,E){var L=z,F=0,M=g,V=b,H=P?L.selfLoopPath:E&&L.parallelPath?L.parallelPath:L.path;H&&_[H]!==void 0&&(F=_[H]),L.head&&L.head!=="none"&&m[L.head]!==void 0&&(M=m[L.head]),L.tail&&L.tail!=="none"&&m[L.tail]!==void 0&&(V=m[L.tail]);var U=p[M],q=p[V];return{pathId:F,headId:M,tailId:V,headLengthRatio:gt(U.length)?0:U.length,tailLengthRatio:gt(q.length)?0:q.length}}},{key:"getDefinition",value:function(){var z=WebGL2RenderingContext,P=z.TRIANGLE_STRIP,E=P,L=y;return{VERTICES:L.verticesPerEdge,VERTEX_SHADER_SOURCE:L.vertexShader,FRAGMENT_SHADER_SOURCE:L.fragmentShader,METHOD:E,UNIFORMS:L.uniforms,ATTRIBUTES:L.attributes,CONSTANT_ATTRIBUTES:L.constantAttributes,CONSTANT_DATA:L.constantData}}},{key:"maybeRegenerateShaders",value:function(){var z=this;if(this.needsShaderRegeneration){this.needsShaderRegeneration=!1;var P=c.map(function(U,q){var W=z.layerLifecycles.get(q);return W!=null&&W.regenerate?W.regenerate():U});y=fi({paths:d,extremities:p,layers:P,antialias:this.renderer.getSetting("antialiasEdges")});var E=this.normalProgram.gl,L=this.normalProgram,F=L.program,M=L.buffer,V=L.vertexShader,H=L.fragmentShader;E.deleteProgram(F),E.deleteBuffer(M),E.deleteShader(V),E.deleteShader(H),this.normalProgram=this.getProgramInfo("normal",E,y.vertexShader,y.fragmentShader,this._pickingBuffer)}}},{key:"process",value:function(z,P,E,L,F,M){var V=P*this.STRIDE;if(F.visibility==="hidden"||E.visibility==="hidden"||L.visibility==="hidden"){for(var H=V+this.STRIDE;V<H;V++)this.floats[V]=0;this.floats[P*this.STRIDE]=jo;return}this.processVisibleItem(Mn(z),V,E,L,F,M)}},{key:"processVisibleItem",value:function(z,P,E,L,F,M){var V,H=this.floats,U=this.ints;H[P++]=M,H[P++]=at(F.color),U[P++]=z,H[P++]=(V=F.opacity)!==null&&V!==void 0?V:1;var q=this.packedAttributeData;Kn(this.attrDescriptors,F,q,F.color,this.layerLifecycles,this.lifecycleIndexOffset),this.edgeAttributeTexture.updateAllAttributesAtRow(M,q)}},{key:"setUniforms",value:function(z,P){var E=this,L=P.gl,F=P.uniformLocations;F.u_matrix&&L.uniformMatrix3fv(F.u_matrix,!1,z.matrix),F.u_sizeRatio&&L.uniform1f(F.u_sizeRatio,z.sizeRatio),F.u_correctionRatio&&L.uniform1f(F.u_correctionRatio,z.correctionRatio),F.u_zoomRatio&&L.uniform1f(F.u_zoomRatio,z.zoomRatio),F.u_pixelRatio&&L.uniform1f(F.u_pixelRatio,z.pixelRatio),F.u_cameraAngle&&L.uniform1f(F.u_cameraAngle,z.cameraAngle),F.u_feather&&L.uniform1f(F.u_feather,z.antiAliasingFeather),F.u_minEdgeThickness&&L.uniform1f(F.u_minEdgeThickness,z.minEdgeThickness),F.u_pickingPadding&&L.uniform1f(F.u_pickingPadding,z.edgePickingPadding),F.u_nodeDataTexture&&L.uniform1i(F.u_nodeDataTexture,z.nodeDataTextureUnit),F.u_nodeDataTextureWidth&&L.uniform1i(F.u_nodeDataTextureWidth,z.nodeDataTextureWidth),F.u_edgeDataTexture&&L.uniform1i(F.u_edgeDataTexture,z.edgeDataTextureUnit),F.u_edgeDataTextureWidth&&L.uniform1i(F.u_edgeDataTextureWidth,z.edgeDataTextureWidth),F.u_edgeFrameTexture&&L.uniform1i(F.u_edgeFrameTexture,z.edgeFrameTextureUnit),F.u_edgeFrameTextureWidth&&L.uniform1i(F.u_edgeFrameTextureWidth,z.edgeFrameTextureWidth),this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&(this.edgeAttributeTexture.bind(pt),F.u_edgeAttributeTexture&&L.uniform1i(F.u_edgeAttributeTexture,pt),F.u_edgeAttributeTextureWidth&&L.uniform1i(F.u_edgeAttributeTextureWidth,this.edgeAttributeTexture.getTextureWidth()),F.u_edgeAttributeTexelsPerEdge&&L.uniform1i(F.u_edgeAttributeTexelsPerEdge,this.edgeAttributeTexture.getTexelsPerItem()));var M=new Set;d.forEach(function(V){V.uniforms.forEach(function(H){M.has(H.name)||(M.add(H.name),E.setTypedUniform(H,P))})}),p.forEach(function(V){V.uniforms.forEach(function(H){M.has(H.name)||(M.add(H.name),E.setTypedUniform(H,P))})}),c.forEach(function(V){V.uniforms.forEach(function(H){M.has(H.name)||(M.add(H.name),E.setTypedUniform(H,P))})})}},{key:"render",value:function(z,P,E){this.maybeRegenerateShaders(),ze(S,"render",this)([z,P,E])}},{key:"renderProgram",value:function(z,P){this.layerLifecycles.forEach(function(E){var L;return(L=E.beforeRender)===null||L===void 0?void 0:L.call(E)}),ze(S,"renderProgram",this)([z,P])}},{key:"uploadAttributeTexture",value:function(){this.edgeAttributeTexture&&this.layout.floatsPerItem>0&&this.edgeAttributeTexture.upload()}},{key:"kill",value:function(){this.layerLifecycles.forEach(function(z){var P;return(P=z.kill)===null||P===void 0?void 0:P.call(z)}),this.edgeAttributeTexture&&(this.edgeAttributeTexture.kill(),this.edgeAttributeTexture=null),ze(S,"kill",this)([])}}])})(mt),T=p[g],A=p[b],w=Y({paths:d,headLengthRatio:gt(T.length)?0:T.length,tailLengthRatio:gt(A.length)?0:A.length},e.label),R=Jo(w),D=function(){return{labelProgram:Ic(r,null,t,w),labelBackgroundProgram:Ec(r,n,t,{shaderConfig:R})}},G=new vc(r,{paths:d,extremities:p,layers:c,nodeShapes:i,nodeLayers:s});return{edgeProgram:new x(r,null,t),createLabelPrograms:D,framePass:G}}function Gc(r){return Ee(r)==="object"&&"uniforms"in r&&Array.isArray(r.uniforms)}function zc(r){return Ee(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function Mc(r){return Ee(r)==="object"&&"uniforms"in r&&"attributes"in r&&"segments"in r}function Wc(r){return Ee(r)==="object"&&"uniforms"in r&&"attributes"in r&&"length"in r}function Bc(r){return Ee(r)==="object"&&"uniforms"in r&&"attributes"in r&&"glsl"in r}function Oc(r){return Ee(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Uc(r){return Ee(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function jc(r){return Ee(r)==="object"&&"glsl"in r&&"name"in r&&!("uniforms"in r)}function Hc(r){if(Gc(r))return r;if(Oc(r))return{name:r.name,glsl:r.glsl,inradiusFactor:r.inradiusFactor,uniforms:[]};throw new Error("Invalid node shape specification: ".concat(JSON.stringify(r)))}function $c(r){if(zc(r))return r;if(Su(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid node layer specification: ".concat(JSON.stringify(r)))}function Vc(r){if(Mc(r))return r;if(Uc(r))return{name:r.name,glsl:r.glsl,segments:r.segments,uniforms:[],attributes:[]};throw new Error("Invalid edge path specification: ".concat(JSON.stringify(r)))}function qc(r){if(Bc(r))return r;if(Eu(r))return{name:r.name,glsl:r.glsl,uniforms:[],attributes:[]};throw new Error("Invalid edge layer specification: ".concat(JSON.stringify(r)))}function Xc(r){if(Wc(r))return r;if(jc(r))return{name:r.name,glsl:r.glsl,length:r.length,widthFactor:r.widthFactor,margin:0,uniforms:[],attributes:[]};throw new Error("Invalid edge extremity specification: ".concat(JSON.stringify(r)))}function es(r){var n,t,e=(n=r?.shapes)!==null&&n!==void 0?n:Dr.shapes,a=(t=r?.layers)!==null&&t!==void 0?t:Dr.layers,i=e.map(Hc),s=a.map($c);if(i.length===0)throw new Error("At least one node shape must be specified.");if(s.length===0)throw new Error("At least one node layer must be specified.");return{shapes:i,layers:s}}function Yc(r){var n,t,e,a=(n=r?.paths)!==null&&n!==void 0?n:Ln.paths,i=(t=r?.extremities)!==null&&t!==void 0?t:Ln.extremities,s=(e=r?.layers)!==null&&e!==void 0?e:Ln.layers,o=a.map(Vc),l=i.map(Xc).filter(function(d){return d!==null}),u=s.map(qc);if(o.length===0)throw new Error("At least one edge path must be specified.");if(u.length===0)throw new Error("At least one edge layer must be specified.");return{paths:o,extremities:l,layers:u}}function ts(r,n){var t={},e=$(r),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;i.variables&&Object.assign(t,i.variables)}}catch(s){e.e(s)}finally{e.f()}return Object.assign(t,n||{}),t}function Kc(r,n,t,e,a){var i=es(e),s=i.shapes,o=i.layers,l=ts(s,e?.variables),u=Yd(r,n,t,{shapes:s,layers:o,label:e?.label,backdrop:e?.backdrop,labelAttachments:e?.labelAttachments},a);return Y(Y({},u),{},{variables:l})}function Zc(r,n,t,e,a,i){var s=Yc(e),o=s.paths,l=s.extremities,u=s.layers,d=es(i),c=d.shapes,h=d.layers,f=ts(o,e?.variables),p=Nc(r,n,t,{paths:o,extremities:l,layers:u,defaultHead:e?.defaultHead,defaultTail:e?.defaultTail,label:e?.label},a,c,h);return Y(Y({},p),{},{variables:f,paths:o})}var Qc=2;function Jc(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:Qc,a=n.canvas,i=a.width,s=a.height,o=t.x,l=t.y,u=t.rowHeight,d=t.maxRowWidth,c={},h=[],f=$(r),p;try{for(f.s();!(p=f.n()).done;){var _=p.value,m=_.width+e,g=_.height+e;if(m>i||g>s||o+m>i&&l+u+g>s){h.push(_);continue}o+m>i&&(d=Math.max(d,o),o=0,l+=u,u=g),_.draw(n,o,l),c[_.key]={x:o,y:l,width:_.width,height:_.height},o+=m,u=Math.max(u,g)}}catch(b){f.e(b)}finally{f.f()}return d=Math.max(d,o),{atlas:c,cursor:{x:o,y:l,rowHeight:u,maxRowWidth:d},remaining:h}}function He(r,n,t,e){var a=Object.defineProperty;try{a({},"",{})}catch{a=0}He=function(i,s,o,l){function u(d,c){He(i,d,function(h){return this._invoke(d,c,h)})}s?a?a(i,s,{value:o,enumerable:!l,configurable:!l,writable:!l}):i[s]=o:(u("next",0),u("throw",1),u("return",2))},He(r,n,t,e)}function Ve(){var r,n,t=typeof Symbol=="function"?Symbol:{},e=t.iterator||"@@iterator",a=t.toStringTag||"@@toStringTag";function i(f,p,_,m){var g=p&&p.prototype instanceof o?p:o,b=Object.create(g.prototype);return He(b,"_invoke",(function(y,v,x){var T,A,w,R=0,D=x||[],G=!1,k={p:0,n:0,v:r,a:S,f:S.bind(r,4),d:function(N,z){return T=N,A=0,w=r,k.n=z,s}};function S(N,z){for(A=N,w=z,n=0;!G&&R&&!P&&n<D.length;n++){var P,E=D[n],L=k.p,F=E[2];N>3?(P=F===z)&&(w=E[(A=E[4])?5:(A=3,3)],E[4]=E[5]=r):E[0]<=L&&((P=N<2&&L<E[1])?(A=0,k.v=z,k.n=E[1]):L<F&&(P=N<3||E[0]>z||z>F)&&(E[4]=N,E[5]=z,k.n=F,A=0))}if(P||N>1)return s;throw G=!0,z}return function(N,z,P){if(R>1)throw TypeError("Generator is already running");for(G&&z===1&&S(z,P),A=z,w=P;(n=A<2?r:w)||!G;){T||(A?A<3?(A>1&&(k.n=-1),S(A,w)):k.n=w:k.v=w);try{if(R=2,T){if(A||(N="next"),n=T[N]){if(!(n=n.call(T,w)))throw TypeError("iterator result is not an object");if(!n.done)return n;w=n.value,A<2&&(A=0)}else A===1&&(n=T.return)&&n.call(T),A<2&&(w=TypeError("The iterator does not provide a '"+N+"' method"),A=1);T=r}else if((n=(G=k.n<0)?w:y.call(v,k))!==s)break}catch(E){T=r,A=1,w=E}finally{R=1}}return{value:n,done:G}}})(f,_,m),!0),b}var s={};function o(){}function l(){}function u(){}n=Object.getPrototypeOf;var d=[][e]?n(n([][e]())):(He(n={},e,function(){return this}),n),c=u.prototype=o.prototype=Object.create(d);function h(f){return Object.setPrototypeOf?Object.setPrototypeOf(f,u):(f.__proto__=u,He(f,a,"GeneratorFunction")),f.prototype=Object.create(c),f}return l.prototype=u,He(c,"constructor",u),He(u,"constructor",l),l.displayName="GeneratorFunction",He(u,a,"GeneratorFunction"),He(c),He(c,a,"Generator"),He(c,e,function(){return this}),He(c,"toString",function(){return"[object Generator]"}),(Ve=function(){return{w:i,m:h}})()}function vi(r,n,t,e,a,i,s){try{var o=r[i](s),l=o.value}catch(u){return void t(u)}o.done?n(l):Promise.resolve(l).then(e,a)}function Bt(r){return function(){var n=this,t=arguments;return new Promise(function(e,a){var i=r.apply(n,t);function s(l){vi(i,e,a,s,o,"next",l)}function o(l){vi(i,e,a,s,o,"throw",l)}s(void 0)})}}var Rn=new Map,pi=!1;function eh(r){return new Promise(function(n,t){var e=new FileReader;e.onload=function(){return n(e.result)},e.onerror=t,e.readAsDataURL(r)})}function th(r){if(!Rn.has(r)){var n=fetch(r).then(function(t){return t.blob()}).then(eh).catch(function(){return Rn.delete(r),null});Rn.set(r,n)}return Rn.get(r)}function nh(r){return Nr.apply(this,arguments)}function Nr(){return Nr=Bt(Ve().m(function r(n){var t,e,a;return Ve().w(function(i){for(;;)switch(i.n){case 0:return t=document.createElement("div"),t.innerHTML=n,e=Array.from(t.querySelectorAll("img[src]")),a=e.filter(function(s){return!s.getAttribute("src").startsWith("data:")}),i.n=1,Promise.all(a.map((function(){var s=Bt(Ve().m(function o(l){var u;return Ve().w(function(d){for(;;)switch(d.n){case 0:return d.n=1,th(l.getAttribute("src"));case 1:u=d.v,u&&l.setAttribute("src",u);case 2:return d.a(2)}},o)}));return function(o){return s.apply(this,arguments)}})()));case 1:return i.a(2,t.innerHTML)}},r)})),Nr.apply(this,arguments)}function ns(r){return Gr.apply(this,arguments)}function Gr(){return Gr=Bt(Ve().m(function r(n){var t,e,a,i,s,o,l,u,d,c,h,f,p,_=arguments;return Ve().w(function(m){for(;;)switch(m.n){case 0:if(t=_.length>1&&_[1]!==void 0?_[1]:1,e=n instanceof SVGElement?new XMLSerializer().serializeToString(n):n,a=new DOMParser,i=a.parseFromString(e,"image/svg+xml"),s=i.querySelector("svg"),s){m.n=1;break}return m.a(2,null);case 1:if(o=parseFloat(s.getAttribute("width")||""),l=parseFloat(s.getAttribute("height")||""),(!(o>0)||!(l>0))&&(u=s.getAttribute("viewBox"),u&&(d=u.trim().split(/[\s,]+/),o=parseFloat(d[2]),l=parseFloat(d[3]))),!(!(o>0)||!(l>0))){m.n=2;break}return console.warn("Sigma: SVG label attachment has no parseable dimensions — skipped."),m.a(2,null);case 2:return c=Math.ceil(o*t),h=Math.ceil(l*t),f=new Blob([e],{type:"image/svg+xml"}),p=URL.createObjectURL(f),m.a(2,new Promise(function(g){var b=new Image;b.onload=function(){var y=document.createElement("canvas");y.width=c,y.height=h,y.getContext("2d").drawImage(b,0,0,c,h),URL.revokeObjectURL(p);try{y.getContext("2d").getImageData(0,0,1,1)}catch(v){if(v instanceof DOMException&&v.name==="SecurityError"){pi||(pi=!0,console.warn('Sigma: A label attachment was skipped because the rendered canvas is tainted. SVG with <foreignObject> (used by the "html" attachment type) is blocked in Chromium and Safari. Use type: "canvas" with Canvas 2D rendering instead.')),g(null);return}throw v}g(y)},b.onerror=function(){URL.revokeObjectURL(p),g(null)},b.src=p}))}},r)})),Gr.apply(this,arguments)}function rh(r,n){var t=document.createElement("div");t.style.cssText="position:fixed;left:-99999px;top:0;visibility:hidden;width:max-content;height:max-content",t.innerHTML=(n?"<style>".concat(n,"</style>"):"")+r,document.body.appendChild(t);var e=t.getBoundingClientRect(),a=e.width,i=e.height;return document.body.removeChild(t),{width:Math.ceil(a),height:Math.ceil(i)}}function ah(r,n,t,e){return zr.apply(this,arguments)}function zr(){return zr=Bt(Ve().m(function r(n,t,e,a){var i,s,o,l,u,d,c,h,f=arguments;return Ve().w(function(p){for(;;)switch(p.n){case 0:return i=f.length>4&&f[4]!==void 0?f[4]:1,s=n instanceof HTMLElement?n.outerHTML:n,p.n=1,nh(s);case 1:return o=p.v,(e==null||a==null)&&(l=rh(o,t),e=e??l.width,a=a??l.height),u=Math.ceil(e*i),d=Math.ceil(a*i),c=t?"<style>".concat(t,"</style>"):"",h='<svg xmlns="http://www.w3.org/2000/svg" '+'width="'.concat(u,'" height="').concat(d,'" viewBox="0 0 ').concat(e," ").concat(a,'">')+'<foreignObject width="'.concat(e,'" height="').concat(a,'">')+'<body xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0">'.concat(c).concat(o,"</body>")+"</foreignObject></svg>",p.a(2,ns(h,1))}},r)})),zr.apply(this,arguments)}function ih(r){return Mr.apply(this,arguments)}function Mr(){return Mr=Bt(Ve().m(function r(n){var t,e=arguments,a;return Ve().w(function(i){for(;;)switch(i.n){case 0:t=e.length>1&&e[1]!==void 0?e[1]:1,a=n.type,i.n=a==="canvas"?1:a==="svg"?2:a==="html"?3:4;break;case 1:return i.a(2,n.canvas);case 2:return i.a(2,ns(n.svg,t));case 3:return i.a(2,ah(n.html,n.css,n.width,n.height,t));case 4:return i.a(2)}},r)})),Mr.apply(this,arguments)}var Lt=2048,oh=(function(){function r(n,t,e){xe(this,r),I(this,"cache",new Map),I(this,"pending",new Set),I(this,"atlas",{}),I(this,"glTexture",null),I(this,"dirty",!0),this.gl=n,this.renderers=t,this.scheduleRender=e,this.packCanvas=document.createElement("canvas"),this.packCanvas.width=Lt,this.packCanvas.height=Lt,this.packCtx=this.packCanvas.getContext("2d")}return _e(r,[{key:"renderAttachment",value:function(t,e,a){var i=this,s="".concat(t,":").concat(e);if(!(this.cache.has(s)||this.pending.has(s))){var o=this.renderers[e];if(o){var l=o(a);if(l){this.pending.add(s);var u=a.pixelRatio;Promise.resolve(l).then((function(){var d=Bt(Ve().m(function c(h){var f;return Ve().w(function(p){for(;;)switch(p.n){case 0:if(i.pending.has(s)){p.n=1;break}return p.a(2);case 1:if(i.pending.delete(s),h){p.n=2;break}return p.a(2);case 2:return p.n=3,ih(h,u);case 3:if(f=p.v,!(!f||f.width===0||f.height===0)){p.n=4;break}return p.a(2);case 4:i.cache.set(s,{image:f,width:f.width,height:f.height}),i.dirty=!0,i.scheduleRender();case 5:return p.a(2)}},c)}));return function(c){return d.apply(this,arguments)}})())}}}}},{key:"regenerateAtlas",value:function(){if(this.dirty){this.dirty=!1;var t=[];if(this.cache.forEach(function(u,d){t.push({key:d,width:u.width,height:u.height,draw:function(h,f,p){h.drawImage(u.image,f,p)}})}),t.length===0){this.atlas={},this.deleteGLTexture();return}var e={x:0,y:0,rowHeight:0,maxRowWidth:0};this.packCtx.clearRect(0,0,Lt,Lt);var a=Jc(t,this.packCtx,e),i=a.atlas,s=a.remaining;this.atlas=i,s.length>0&&console.warn("Sigma: ".concat(s.length," label attachment(s) could not fit in the ").concat(Lt,"x").concat(Lt," atlas and will not be rendered.")),this.deleteGLTexture();var o=this.gl,l=o.createTexture();o.activeTexture(o.TEXTURE0+da),o.bindTexture(o.TEXTURE_2D,l),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,o.RGBA,o.UNSIGNED_BYTE,this.packCanvas),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),this.glTexture=l}}},{key:"bindTexture",value:function(t){if(this.glTexture){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.glTexture)}}},{key:"getEntry",value:function(t,e){var a="".concat(t,":").concat(e);return this.atlas[a]||null}},{key:"invalidateNode",value:function(t){var e="".concat(t,":"),a=$(this.cache.keys()),i;try{for(a.s();!(i=a.n()).done;){var s=i.value;s.startsWith(e)&&(this.cache.delete(s),this.dirty=!0)}}catch(d){a.e(d)}finally{a.f()}var o=$(this.pending),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;u.startsWith(e)&&this.pending.delete(u)}}catch(d){o.e(d)}finally{o.f()}}},{key:"restore",value:function(){this.glTexture=null,this.dirty=!0}},{key:"clear",value:function(){this.cache.clear(),this.pending.clear(),this.atlas={},this.dirty=!0,this.deleteGLTexture()}},{key:"kill",value:function(){this.clear(),this.packCanvas=null,this.packCtx=null,this.gl=null}},{key:"deleteGLTexture",value:function(){this.glTexture&&(this.gl.deleteTexture(this.glTexture),this.glTexture=null)}}])})(),mi=(function(){function r(n){xe(this,r),I(this,"buckets",new Map),I(this,"keyDepth",new Map);var t=$(n),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;this.buckets.set(a,new Set)}}catch(i){t.e(i)}finally{t.f()}}return _e(r,[{key:"has",value:function(t){return this.keyDepth.has(t)}},{key:"getBucket",value:function(t){return this.buckets.get(t)}},{key:"set",value:function(t,e){var a,i=this.keyDepth.get(t);if(i!==e){var s=this.buckets.get(e);if(!s)throw new Error('Sigma: "'.concat(e,'" is not a declared depth layer'));i!==void 0&&((a=this.buckets.get(i))===null||a===void 0||a.delete(t)),s.add(t),this.keyDepth.set(t,e)}}},{key:"remove",value:function(t){var e=this.keyDepth.get(t);e!==void 0&&(this.buckets.get(e).delete(t),this.keyDepth.delete(t))}},{key:"clearAll",value:function(){var t=$(this.buckets.values()),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;a.clear()}}catch(i){t.e(i)}finally{t.f()}this.keyDepth.clear()}},{key:"getSorted",value:function(t,e){var a=this.buckets.get(t);return!a||a.size===0?[]:ce(a).sort(function(i,s){return e(i)-e(s)})}}])})(),sh=(function(r){function n(t,e){return xe(this,n),Me(this,n,[t,2,e])}return We(n,r),_e(n,[{key:"updateNode",value:function(e,a,i,s,o,l,u,d){var c=this.indexMap.get(e);if(c===void 0)throw new Error('Node "'.concat(e,'" not allocated in NodeDataTexture'));var h=wt(d),f=De(h,4),p=f[0],_=f[1],m=f[2],g=f[3],b=c*2*4;this.data[b]=a,this.data[b+1]=i,this.data[b+2]=s,this.data[b+3]=o,this.data[b+4]=l,this.data[b+5]=u,this.data[b+6]=p*65536+_*256+m,this.data[b+7]=g/255,this.markDirty(c)}}])})(la),lh=1024,uh=1.5,bi=(function(){function r(n,t){var e;if(xe(this,r),I(this,"texture",null),I(this,"framebuffer",null),!n.getExtension("EXT_color_buffer_float"))throw new Error("sigma: EXT_color_buffer_float is required for label/edge placement but is unavailable in this WebGL2 context.");this.gl=n,this.maxTextureSize=n.getParameter(n.MAX_TEXTURE_SIZE),this.channels=t.channels,this.capacity=this.roundUpToPowerOfTwo((e=t.initialCapacity)!==null&&e!==void 0?e:lh);var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.create()}return _e(r,[{key:"roundUpToPowerOfTwo",value:function(t){return Math.pow(2,Math.ceil(Math.log2(Math.max(1,t))))}},{key:"computeDimensions",value:function(t){var e=Math.min(t,this.maxTextureSize),a=Math.ceil(t/e);return{width:e,height:a}}},{key:"create",value:function(){var t=this.gl,e=this.channels===1?t.R32F:t.RGBA32F,a=this.channels===1?t.RED:t.RGBA;if(this.texture=t.createTexture(),t.activeTexture(t.TEXTURE0),t.bindTexture(t.TEXTURE_2D,this.texture),t.texImage2D(t.TEXTURE_2D,0,e,this.textureWidth,this.textureHeight,0,a,t.FLOAT,null),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),this.framebuffer=t.createFramebuffer(),t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,this.texture,0),t.checkFramebufferStatus(t.FRAMEBUFFER)!==t.FRAMEBUFFER_COMPLETE)throw new Error("sigma: float framebuffer for frame-pass placement is incomplete.");t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindTexture(t.TEXTURE_2D,null)}},{key:"ensureCapacity",value:function(t){if(!(t<=this.capacity)){var e=this.gl;this.capacity=this.roundUpToPowerOfTwo(Math.ceil(t*uh));var a=this.computeDimensions(this.capacity);this.textureWidth=a.width,this.textureHeight=a.height,this.texture&&e.deleteTexture(this.texture),this.framebuffer&&e.deleteFramebuffer(this.framebuffer),this.create()}}},{key:"bindAsRenderTarget",value:function(){var t=this.gl;t.bindFramebuffer(t.FRAMEBUFFER,this.framebuffer),t.viewport(0,0,this.textureWidth,this.textureHeight)}},{key:"bind",value:function(t){var e=this.gl;e.activeTexture(e.TEXTURE0+t),e.bindTexture(e.TEXTURE_2D,this.texture)}},{key:"getTexture",value:function(){return this.texture}},{key:"getTextureWidth",value:function(){return this.textureWidth}},{key:"getTextureHeight",value:function(){return this.textureHeight}},{key:"restore",value:function(){this.gl.getExtension("EXT_color_buffer_float"),this.create()}},{key:"kill",value:function(){var t=this.gl;this.texture&&(t.deleteTexture(this.texture),this.texture=null),this.framebuffer&&(t.deleteFramebuffer(this.framebuffer),this.framebuffer=null)}}])})(),dh=(function(r){function n(t,e){return xe(this,n),Me(this,n,[t,2,e])}return We(n,r),_e(n,[{key:"updateEdge",value:function(e,a,i,s,o,l){var u=arguments.length>6&&arguments[6]!==void 0?arguments[6]:0,d=arguments.length>7&&arguments[7]!==void 0?arguments[7]:0,c=arguments.length>8&&arguments[8]!==void 0?arguments[8]:0,h=this.indexMap.get(e);if(h===void 0)throw new Error('Edge "'.concat(e,'" not allocated in EdgeDataTexture'));var f=h*this.TEXELS_PER_ITEM*4;this.data[f+0]=a,this.data[f+1]=i,this.data[f+2]=s,this.data[f+3]=0,this.data[f+4]=o,this.data[f+5]=l,this.data[f+6]=u,this.data[f+7]=(d&15)<<4|c&15,this.markDirty(h)}}])})(la);function ch(r,n){if(r==null)return{};var t={};for(var e in r)if({}.hasOwnProperty.call(r,e)){if(n.indexOf(e)!==-1)continue;t[e]=r[e]}return t}function yi(r,n){if(r==null)return{};var t,e,a=ch(r,n);if(Object.getOwnPropertySymbols){var i=Object.getOwnPropertySymbols(r);for(e=0;e<i.length;e++)t=i[e],n.indexOf(t)===-1&&{}.propertyIsEnumerable.call(r,t)&&(a[t]=r[t])}return a}var hh=["factor"],fh=["factor"],xi=1.5,_r={x:.5,y:.5,angle:0,ratio:1},_i=(function(r){function n(){var t;xe(this,n);for(var e=arguments.length,a=new Array(e),i=0;i<e;i++)a[i]=arguments[i];return t=Me(this,n,[].concat(a)),I(t,"minRatio",null),I(t,"maxRatio",null),I(t,"enabled",!0),I(t,"enabledZooming",!0),I(t,"enabledPanning",!0),I(t,"enabledRotation",!0),I(t,"constrainState",null),I(t,"state",Y({},_r)),I(t,"previousState",Y({},_r)),I(t,"nextFrame",null),I(t,"currentAnimationFrom",null),I(t,"currentAnimationTo",null),I(t,"animationCallback",null),t}return We(n,r),_e(n,[{key:"x",get:function(){return this.state.x}},{key:"y",get:function(){return this.state.y}},{key:"angle",get:function(){return this.state.angle}},{key:"ratio",get:function(){return this.state.ratio}},{key:"getState",value:function(){return Y({},this.state)}},{key:"getPreviousState",value:function(){return Y({},this.previousState)}},{key:"getBoundedRatio",value:function(e){var a=e;return typeof this.minRatio=="number"&&(a=Math.max(a,this.minRatio)),typeof this.maxRatio=="number"&&(a=Math.min(a,this.maxRatio)),a}},{key:"validateState",value:function(e){var a=this.getState();return this.enabledPanning&&typeof e.x=="number"&&(a.x=e.x),this.enabledPanning&&typeof e.y=="number"&&(a.y=e.y),this.enabledZooming&&typeof e.ratio=="number"&&(a.ratio=this.getBoundedRatio(e.ratio)),this.enabledRotation&&typeof e.angle=="number"&&(a.angle=e.angle),this.constrainState?this.constrainState(a):a}},{key:"isAnimating",value:function(){return this.nextFrame!==null}},{key:"setState",value:function(e){if(!this.enabled)return this;var a=this.validateState(e);return Qu(this.state,a)?this:(this.previousState=this.state,this.state=a,this.emit("updated",this.getState()),this)}},{key:"updateState",value:function(e){return this.setState(e(this.getState())),this}},{key:"animate",value:function(e,a){var i=this;return this.enabled?new Promise(function(s){return i.runAnimation(e,Y(Y({},td),a),s)}):Promise.resolve()}},{key:"cancelAnimation",value:function(){return this.nextFrame!==null&&(cancelAnimationFrame(this.nextFrame),this.nextFrame=null),this.resolveAnimation(),this.emitAnimationEnd(!1),this}},{key:"zoomIn",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?xi:a,s=yi(e,hh);return this.animate({ratio:this.ratio/i},s)}},{key:"zoomOut",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{},a=e.factor,i=a===void 0?xi:a,s=yi(e,fh);return this.animate({ratio:this.ratio*i},s)}},{key:"reset",value:function(e){return this.animate(_r,e)}},{key:"runAnimation",value:function(e,a,i){var s=this,o=Ao(a.easing),l=Date.now(),u=this.getState(),d=this.validateState(e),c=function(){if(!s.enabled){s.cancelAnimation();return}var f=a.duration>0?(Date.now()-l)/a.duration:1;if(f>=1){s.nextFrame=null,s.setState(d),s.resolveAnimation(),s.emitAnimationEnd(!0);return}var p=o(f);s.setState({x:u.x+(d.x-u.x)*p,y:u.y+(d.y-u.y)*p,angle:u.angle+(d.angle-u.angle)*p,ratio:u.ratio+(d.ratio-u.ratio)*p}),s.nextFrame=requestAnimationFrame(c)};this.cancelAnimation(),this.currentAnimationFrom=u,this.currentAnimationTo=d,this.animationCallback=i,this.emit("animationStart",{from:u,to:d}),c()}},{key:"resolveAnimation",value:function(){var e=this.animationCallback;this.animationCallback=null,e&&e()}},{key:"emitAnimationEnd",value:function(e){var a=this.currentAnimationFrom,i=this.currentAnimationTo;!a||!i||(this.currentAnimationFrom=null,this.currentAnimationTo=null,this.emit("animationEnd",{from:a,to:i,completed:e}))}}],[{key:"from",value:function(e){var a=new n;return a.setState(e)}}])})(ta);function $e(r,n){var t=n.getBoundingClientRect();return{x:r.clientX-t.left,y:r.clientY-t.top}}function rt(r,n){var t=Y(Y({},$e(r,n)),{},{sigmaDefaultPrevented:!1,preventSigmaDefault:function(){t.sigmaDefaultPrevented=!0},original:r});return t}function yt(r){var n="x"in r?r:Y(Y({},r.touches[0]||r.previousTouches[0]),{},{original:r.original,sigmaDefaultPrevented:r.sigmaDefaultPrevented,preventSigmaDefault:function(){r.sigmaDefaultPrevented=!0,n.sigmaDefaultPrevented=!0}});return n}function gh(r,n){var t=rt(r,n);return t.delta=rs(r),t}var vh=2;function Fn(r){for(var n=[],t=0,e=Math.min(r.length,vh);t<e;t++)n.push(r[t]);return n}function nn(r,n,t){var e={touches:Fn(r.touches).map(function(a){return $e(a,t)}),previousTouches:n.map(function(a){return $e(a,t)}),sigmaDefaultPrevented:!1,preventSigmaDefault:function(){e.sigmaDefaultPrevented=!0},original:r};return e}function rs(r){if(typeof r.deltaY<"u")return r.deltaY*-3/360;if(typeof r.detail<"u")return r.detail/-9;throw new Error("Captor: could not extract delta from event.")}var as=(function(r){function n(t,e){var a;return xe(this,n),a=Me(this,n),a.container=t,a.renderer=e,a}return We(n,r),_e(n)})(ta),ph=["doubleClickTimeout","doubleClickZoomingDuration","doubleClickZoomingRatio","dragTimeout","draggedEventsTolerance","enableCameraMouseRotation","gestureTarget","inertiaDuration","inertiaRatio","zoomDuration","zoomingRatio"],mh=ph.reduce(function(r,n){return Y(Y({},r),{},I({},n,na[n]))},{});function rn(r){return r instanceof PointerEvent&&r.pointerType==="touch"}var bh=(function(r){function n(t,e){var a;return xe(this,n),a=Me(this,n,[t,e]),I(a,"enabled",!0),I(a,"draggedEvents",0),I(a,"downStartTime",null),I(a,"lastMouseX",null),I(a,"lastMouseY",null),I(a,"isMouseDown",!1),I(a,"isMoving",!1),I(a,"isPanningStage",!1),I(a,"movingTimeout",null),I(a,"startCameraState",null),I(a,"clicks",0),I(a,"doubleClickTimeout",null),I(a,"isRightMouseDown",!1),I(a,"startRotationAngle",null),I(a,"startCameraAngle",null),I(a,"currentWheelDirection",0),I(a,"lastWheelAnimationId",0),I(a,"settings",mh),a.handleRightClick=a.handleRightClick.bind(a),a.handleDown=a.handleDown.bind(a),a.handleUp=a.handleUp.bind(a),a.handleMove=a.handleMove.bind(a),a.handleWheel=a.handleWheel.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleEnter=a.handleEnter.bind(a),t.addEventListener("contextmenu",a.handleRightClick,{capture:!1}),t.addEventListener("pointerdown",a.handleDown,{capture:!1}),t.addEventListener("wheel",a.handleWheel,{capture:!1,passive:!1}),t.addEventListener("pointerleave",a.handleLeave,{capture:!1}),t.addEventListener("pointerenter",a.handleEnter,{capture:!1}),document.addEventListener("pointermove",a.handleMove,{capture:!1}),document.addEventListener("pointerup",a.handleUp,{capture:!1}),a}return We(n,r),_e(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("contextmenu",this.handleRightClick),e.removeEventListener("pointerdown",this.handleDown),e.removeEventListener("wheel",this.handleWheel),e.removeEventListener("pointerleave",this.handleLeave),e.removeEventListener("pointerenter",this.handleEnter),document.removeEventListener("pointermove",this.handleMove),document.removeEventListener("pointerup",this.handleUp)}},{key:"handleClick",value:function(e){var a=this;if(this.enabled){if(this.clicks++,this.clicks===2)return this.clicks=0,typeof this.doubleClickTimeout=="number"&&(clearTimeout(this.doubleClickTimeout),this.doubleClickTimeout=null),this.handleDoubleClick(e);setTimeout(function(){a.clicks=0,a.doubleClickTimeout=null},this.settings.doubleClickTimeout),this.draggedEvents<this.settings.draggedEventsTolerance&&this.emit("click",rt(e,this.container))}}},{key:"handleRightClick",value:function(e){this.enabled&&(this.settings.enableCameraMouseRotation&&e.preventDefault(),this.emit("rightClick",rt(e,this.container)))}},{key:"handleDoubleClick",value:function(e){if(this.enabled){e.preventDefault(),e.stopPropagation();var a=rt(e,this.container);if(this.emit("doubleClick",a),!a.sigmaDefaultPrevented){var i=this.renderer.getCamera(),s=i.getBoundedRatio(i.getState().ratio/this.settings.doubleClickZoomingRatio);i.animate(this.renderer.getViewportZoomedState($e(e,this.container),s),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}}},{key:"handleDown",value:function(e){if(!(!this.enabled||rn(e))){if(e.button===0){this.startCameraState=this.renderer.getCamera().getState();var a=$e(e,this.container),i=a.x,s=a.y;this.lastMouseX=i,this.lastMouseY=s,this.draggedEvents=0,this.downStartTime=Date.now(),this.isMouseDown=!0}if(e.button===2&&this.settings.enableCameraMouseRotation){var o=$e(e,this.container),l=o.x,u=o.y,d=this.container.offsetWidth/2,c=this.container.offsetHeight/2;this.startRotationAngle=Math.atan2(u-c,l-d),this.startCameraAngle=this.renderer.getCamera().getState().angle,this.isRightMouseDown=!0}this.emit("mousedown",rt(e,this.container))}}},{key:"handleUp",value:function(e){var a=this;if(!(!this.enabled||rn(e)||!this.isMouseDown&&!this.isRightMouseDown)){if(this.isRightMouseDown){this.isRightMouseDown=!1,this.startRotationAngle=null,this.startCameraAngle=null,this.emit("mouseup",rt(e,this.container));return}var i=this.renderer.getCamera();this.isMouseDown=!1,this.isPanningStage&&(this.isPanningStage=!1,this.renderer._setPanning(!1)),typeof this.movingTimeout=="number"&&(clearTimeout(this.movingTimeout),this.movingTimeout=null);var s=$e(e,this.container),o=s.x,l=s.y,u=i.getState(),d=i.getPreviousState();this.isMoving?i.animate({x:u.x+this.settings.inertiaRatio*(u.x-d.x),y:u.y+this.settings.inertiaRatio*(u.y-d.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"}):(this.lastMouseX!==o||this.lastMouseY!==l)&&i.setState({x:u.x,y:u.y}),this.isMoving=!1,setTimeout(function(){var c=a.draggedEvents>0;a.draggedEvents=0;var h=a.renderer.getSetting("hideEdgesOnMove")||a.renderer.getSetting("hideLabelsOnMove");c&&h&&a.renderer.refresh()},0),this.emit("mouseup",rt(e,this.container)),(e.target===this.container||e.composedPath()[0]===this.container)&&this.handleClick(e)}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||rn(e))){var i=rt(e,this.container);if(this.emit("mousemovebody",i),(e.target===this.container||e.composedPath()[0]===this.container)&&this.emit("mousemove",i),this.isMouseDown&&this.draggedEvents++,!i.sigmaDefaultPrevented){if(this.isMouseDown){this.isMoving=!0,typeof this.movingTimeout=="number"&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.movingTimeout=null,a.isMoving=!1},this.settings.dragTimeout);var s=this.renderer.getCamera(),o=$e(e,this.container),l=o.x,u=o.y,d=this.renderer.viewportToFramedGraph({x:this.lastMouseX,y:this.lastMouseY}),c=this.renderer.viewportToFramedGraph({x:l,y:u}),h=d.x-c.x,f=d.y-c.y,p=s.getState(),_=p.x+h,m=p.y+f;this.isPanningStage||(this.isPanningStage=!0,this.renderer._setPanning(!0)),s.setState({x:_,y:m}),this.lastMouseX=l,this.lastMouseY=u,e.preventDefault(),e.stopPropagation()}if(this.isRightMouseDown){var g=$e(e,this.container),b=g.x,y=g.y,v=this.container.offsetWidth/2,x=this.container.offsetHeight/2,T=Math.atan2(y-x,b-v),A=T-this.startRotationAngle,w=this.renderer.getCamera();w.setState({angle:this.startCameraAngle+A}),e.preventDefault(),e.stopPropagation()}}}}},{key:"handleLeave",value:function(e){rn(e)||this.emit("mouseleave",rt(e,this.container))}},{key:"handleEnter",value:function(e){rn(e)||this.emit("mouseenter",rt(e,this.container))}},{key:"handleWheel",value:function(e){var a=this,i=this.renderer.getCamera();if(!(!this.enabled||!i.enabledZooming)){var s=gh(e,this.container);if(this.emit("wheel",s),!s.sigmaDefaultPrevented){var o=this.settings.gestureTarget;if(o!=="page"){if(o==="shared"&&!e.ctrlKey&&!e.metaKey){this.renderer._showGestureHint("wheel");return}var l=rs(e);if(l){e.preventDefault(),e.stopPropagation();var u=i.getState().ratio,d=l>0?1/this.settings.zoomingRatio:this.settings.zoomingRatio,c=i.getBoundedRatio(u*d),h=l>0?1:-1,f=Date.now();if(u!==c&&!(this.currentWheelDirection===h&&this.lastWheelTriggerTime&&f-this.lastWheelTriggerTime<this.settings.zoomDuration/5)){var p=++this.lastWheelAnimationId;i.animate(this.renderer.getViewportZoomedState($e(e,this.container),c),{easing:"quadraticOut",duration:this.settings.zoomDuration}).then(function(){a.lastWheelAnimationId===p&&(a.currentWheelDirection=0)}),this.currentWheelDirection=h,this.lastWheelTriggerTime=f}}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(as),yh=["dragTimeout","gestureTarget","inertiaDuration","inertiaRatio","doubleClickTimeout","doubleClickZoomingRatio","doubleClickZoomingDuration","tapMoveTolerance"],xh=yh.reduce(function(r,n){return Y(Y({},r),{},I({},n,na[n]))},{}),_h=(function(r){function n(t,e){var a;return xe(this,n),a=Me(this,n,[t,e]),I(a,"enabled",!0),I(a,"isMoving",!1),I(a,"hasMoved",!1),I(a,"isPanningStage",!1),I(a,"isZoomingStage",!1),I(a,"touchMode",0),I(a,"startTouchesPositions",[]),I(a,"lastTouches",[]),I(a,"lastTap",null),I(a,"settings",xh),a.handleStart=a.handleStart.bind(a),a.handleLeave=a.handleLeave.bind(a),a.handleMove=a.handleMove.bind(a),t.addEventListener("touchstart",a.handleStart,{capture:!1}),t.addEventListener("touchcancel",a.handleLeave,{capture:!1}),document.addEventListener("touchend",a.handleLeave,{capture:!1,passive:!1}),document.addEventListener("touchmove",a.handleMove,{capture:!1,passive:!1}),a}return We(n,r),_e(n,[{key:"kill",value:function(){var e=this.container;e.removeEventListener("touchstart",this.handleStart),e.removeEventListener("touchcancel",this.handleLeave),document.removeEventListener("touchend",this.handleLeave),document.removeEventListener("touchmove",this.handleMove)}},{key:"getDimensions",value:function(){return{width:this.container.offsetWidth,height:this.container.offsetHeight}}},{key:"doesCapture",value:function(e){var a=this.settings.gestureTarget;return a==="graph"?!0:a==="page"?!1:e>=2}},{key:"syncStageFlags",value:function(){var e=this.touchMode===1&&this.hasMoved,a=this.touchMode===2;e!==this.isPanningStage&&(this.isPanningStage=e,this.renderer._setPanning(e)),a!==this.isZoomingStage&&(this.isZoomingStage=a,this.renderer._setZooming(a))}},{key:"handleStart",value:function(e){var a=this;if(this.enabled){var i=Fn(e.touches);if(this.touchMode=i.length,this.startCameraState=this.renderer.getCamera().getState(),this.startTouchesPositions=i.map(function(f){return $e(f,a.container)}),this.touchMode===2){var s=De(this.startTouchesPositions,2),o=s[0],l=o.x,u=o.y,d=s[1],c=d.x,h=d.y;this.startTouchesAngle=Math.atan2(h-u,c-l),this.startTouchesDistance=Math.sqrt(Math.pow(c-l,2)+Math.pow(h-u,2))}this.syncStageFlags(),this.emit("touchdown",nn(e,this.lastTouches,this.container)),this.lastTouches=i,this.lastTouchesPositions=this.startTouchesPositions,e.cancelable&&(this.doesCapture(e.touches.length)||this.renderer._hasNodeDrag())&&e.preventDefault()}}},{key:"handleLeave",value:function(e){if(!(!this.enabled||!this.startTouchesPositions.length)){switch(e.cancelable&&this.doesCapture(this.touchMode)&&e.preventDefault(),this.movingTimeout&&(this.isMoving=!1,clearTimeout(this.movingTimeout)),this.touchMode){case 2:if(e.touches.length===1){this.handleStart(e);break}case 1:if(this.isMoving){var a=this.renderer.getCamera(),i=a.getState(),s=a.getPreviousState();a.animate({x:i.x+this.settings.inertiaRatio*(i.x-s.x),y:i.y+this.settings.inertiaRatio*(i.y-s.y)},{duration:this.settings.inertiaDuration,easing:"quadraticOut"})}this.hasMoved=!1,this.isMoving=!1,this.touchMode=0;break}if(this.syncStageFlags(),this.emit("touchup",nn(e,this.lastTouches,this.container)),!e.touches.length){var o=$e(this.lastTouches[0],this.container),l=this.startTouchesPositions[0],u=Math.pow(o.x-l.x,2)+Math.pow(o.y-l.y,2);if(!e.touches.length&&u<Math.pow(this.settings.tapMoveTolerance,2))if(this.lastTap&&Date.now()-this.lastTap.time<this.settings.doubleClickTimeout){var d=nn(e,this.lastTouches,this.container);if(this.emit("doubletap",d),this.lastTap=null,!d.sigmaDefaultPrevented&&this.settings.gestureTarget!=="page"){var c=this.renderer.getCamera(),h=c.getBoundedRatio(c.getState().ratio/this.settings.doubleClickZoomingRatio);c.animate(this.renderer.getViewportZoomedState(o,h),{easing:"quadraticInOut",duration:this.settings.doubleClickZoomingDuration})}}else{var f=nn(e,this.lastTouches,this.container);this.emit("tap",f),this.lastTap={time:Date.now(),position:f.touches[0]||f.previousTouches[0]}}}this.lastTouches=Fn(e.touches),this.startTouchesPositions=[]}}},{key:"handleMove",value:function(e){var a=this;if(!(!this.enabled||!this.startTouchesPositions.length)){var i=this.doesCapture(e.touches.length);i&&e.preventDefault();var s=Fn(e.touches),o=s.map(function(H){return $e(H,a.container)}),l=this.lastTouches;this.lastTouches=s,this.lastTouchesPositions=o;var u=nn(e,l,this.container);if(this.emit("touchmove",u),!u.sigmaDefaultPrevented&&(this.hasMoved||(this.hasMoved=o.some(function(H,U){var q=a.startTouchesPositions[U];return q&&(H.x!==q.x||H.y!==q.y)})),!!this.hasMoved)){if(!i){this.settings.gestureTarget==="shared"&&this.renderer._showGestureHint("touch");return}this.isMoving=!0,this.syncStageFlags(),this.movingTimeout&&clearTimeout(this.movingTimeout),this.movingTimeout=window.setTimeout(function(){a.isMoving=!1},this.settings.dragTimeout);var d=this.renderer.getCamera(),c=this.startCameraState,h=this.renderer.getSetting("stagePadding");switch(this.touchMode){case 1:{var f=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0]),p=f.x,_=f.y,m=this.renderer.viewportToFramedGraph(o[0]),g=m.x,b=m.y;d.setState({x:c.x+p-g,y:c.y+_-b});break}case 2:{var y={x:.5,y:.5,angle:0,ratio:1},v=o[0],x=v.x,T=v.y,A=o[1],w=A.x,R=A.y,D=Math.atan2(R-T,w-x)-this.startTouchesAngle,G=Math.hypot(R-T,w-x)/this.startTouchesDistance,k=d.getBoundedRatio(c.ratio/G);y.ratio=k,y.angle=c.angle+D;var S=this.getDimensions(),N=this.renderer.viewportToFramedGraph((this.startTouchesPositions||[])[0],{cameraState:c}),z=Math.min(S.width,S.height)-2*h,P=z/S.width,E=z/S.height,L=k/z,F=x-z/2/P,M=T-z/2/E,V=po({x:F,y:M},y.angle);F=V.x,M=V.y,y.x=N.x-F*L,y.y=N.y+M*L,d.setState(y);break}}}}}},{key:"setSettings",value:function(e){this.settings=e}}])})(as),Th=(function(){function r(n,t,e,a){xe(this,r),I(this,"pendingNode",null),I(this,"session",null),this.graph=n,this.viewportToGraph=t,this.setNodesState=e,this.emit=a}return _e(r,[{key:"start",value:function(t,e,a,i,s){var o=a(t),l=!1;if(this.emit("nodeDragStart",{node:t,allDraggedNodes:o,event:e,preventSigmaDefault:function(){l=!0}}),l)return!1;var u=new Map,d=$(o),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;u.set(h,{x:this.graph.getNodeAttribute(h,i),y:this.graph.getNodeAttribute(h,s)})}}catch(f){d.e(f)}finally{d.f()}return this.session={node:t,allNodes:o,startPosition:this.viewportToGraph(e),startNodePositions:u,xAttr:i,yAttr:s},this.setNodesState(o,{isDragged:!0}),!0}},{key:"applyMove",value:function(t,e){var a=this.session,i=a.allNodes,s=a.startNodePositions,o=a.startPosition,l=a.xAttr,u=a.yAttr,d=this.viewportToGraph(t),c={x:d.x-o.x,y:d.y-o.y},h=$(i),f;try{for(h.s();!(f=h.n()).done;){var p=f.value,_=s.get(p);if(!(!_||!this.graph.hasNode(p))){var m={x:_.x+c.x,y:_.y+c.y};e?this.graph.mergeNodeAttributes(p,e(m,p)):(this.graph.setNodeAttribute(p,l,m.x),this.graph.setNodeAttribute(p,u,m.y))}}}catch(g){h.e(g)}finally{h.f()}}},{key:"end",value:function(){if(this.pendingNode=null,!this.session)return null;var t=this.session,e=t.node,a=t.allNodes;return this.setNodesState(a,{isDragged:!1}),this.session=null,{node:e,allNodes:a}}},{key:"removeNode",value:function(t){t===this.pendingNode&&(this.pendingNode=null),this.session&&(this.session.node===t?(this.setNodesState(this.session.allNodes,{isDragged:!1}),this.session=null):this.session.allNodes.includes(t)&&(this.session.allNodes=this.session.allNodes.filter(function(e){return e!==t}),this.session.startNodePositions.delete(t)))}},{key:"clear",value:function(){this.pendingNode=null,this.session=null}}])})();function Ti(r,n){return r<n?"".concat(r,"\0").concat(n):"".concat(n,"\0").concat(r)}var Sh=(function(){function r(n,t){xe(this,r),I(this,"groups",new Map),I(this,"edgeToGroupKey",new Map),this.graph=n,this.onGroupChanged=t}return _e(r,[{key:"getGroupKey",value:function(t){return Ti(this.graph.source(t),this.graph.target(t))}},{key:"sortGroup",value:function(t,e){var a=this,i=e.split("\0")[0];t.sort(function(s,o){var l=a.graph.source(s)===i||!a.graph.isDirected(s)?0:1,u=a.graph.source(o)===i||!a.graph.isDirected(o)?0:1;return l-u})}},{key:"register",value:function(t){var e=this.getGroupKey(t),a=this.groups.get(e);a||(a=[],this.groups.set(e,a)),a.includes(t)||a.push(t),this.edgeToGroupKey.set(t,e),a.length>1&&this.sortGroup(a,e),this.onGroupChanged(a,a.length)}},{key:"unregister",value:function(t){var e=this.edgeToGroupKey.get(t);if(e){this.edgeToGroupKey.delete(t);var a=this.groups.get(e);if(a){var i=a.indexOf(t);i!==-1&&a.splice(i,1),a.length===0?this.groups.delete(e):this.onGroupChanged(a,a.length)}}}},{key:"getGroup",value:function(t){var e,a=this.edgeToGroupKey.get(t);return a?(e=this.groups.get(a))!==null&&e!==void 0?e:[]:[]}},{key:"getSiblings",value:function(t){return this.getGroup(t).filter(function(e){return e!==t})}},{key:"rebuild",value:function(){var t=this;this.groups.clear(),this.edgeToGroupKey.clear(),this.graph.forEachEdge(function(l,u,d,c){var h=Ti(d,c),f=t.groups.get(h);f||(f=[],t.groups.set(h,f)),f.push(l),t.edgeToGroupKey.set(l,h)});var e=$(this.groups),a;try{for(e.s();!(a=e.n()).done;){var i=De(a.value,2),s=i[0],o=i[1];o.length>1&&this.sortGroup(o,s),this.onGroupChanged(o,o.length)}}catch(l){e.e(l)}finally{e.f()}}},{key:"clear",value:function(){this.groups.clear(),this.edgeToGroupKey.clear()}}])})();function Si(r,n){var t;if(r===!1||r==="extend"||r==="separate")return r;var e=r[n];return e!==void 0?e:(t=r.default)!==null&&t!==void 0?t:!1}function Ei(r){return r===!1?!1:r==="extend"||r==="separate"?!0:Object.values(r).some(function(n){return n==="extend"||n==="separate"})}function wi(r){return r==="separate"?!0:r===!1||r==="extend"?!1:r.default==="separate"?!0:Object.values(r).includes("separate")}var je={node:{parent:null,eventSuffix:"Node",payloadKey:"node",isEnabled:function(){return!0},writesPickingThisFrame:function(){return!0},setHover:function(n,t,e){return n.setNodeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.cursor},isHitValid:function(n,t){var e;return((e=n.nodeDataCache[t])===null||e===void 0?void 0:e.visibility)!=="hidden"}},edge:{parent:null,eventSuffix:"Edge",payloadKey:"edge",isEnabled:function(n){return!!n.settings.enableEdgeEvents},writesPickingThisFrame:function(n){return!!n.settings.enableEdgeEvents},setHover:function(n,t,e){return n.setEdgeState(t,{isHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.cursor}},nodeLabel:{parent:"node",eventSuffix:"NodeLabel",payloadKey:"node",isEnabled:function(n){return wi(n.settings.nodeLabelEvents)},writesPickingThisFrame:function(n){return Ei(n.settings.nodeLabelEvents)},setHover:function(n,t,e){return n.setNodeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.nodeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=Si(e.settings.nodeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"node",key:n.key}:n}},edgeLabel:{parent:"edge",eventSuffix:"EdgeLabel",payloadKey:"edge",isEnabled:function(n){return wi(n.settings.edgeLabelEvents)},writesPickingThisFrame:function(n){return Ei(n.settings.edgeLabelEvents)},setHover:function(n,t,e){return n.setEdgeState(t,{isLabelHovered:e})},getCursor:function(n,t){var e;return(e=n.edgeDataCache[t])===null||e===void 0?void 0:e.labelCursor},resolveForVerb:function(n,t,e){var a=Si(e.settings.edgeLabelEvents,t);return a===!1?null:a==="extend"?{kind:"edge",key:n.key}:n}}},At=["node","edge","nodeLabel","edgeLabel"];function Eh(){return{lookup:[null],idsByKind:{node:new Map,edge:new Map,nodeLabel:new Map,edgeLabel:new Map},nextId:1}}function Et(r,n,t){var e;return(e=r.idsByKind[n].get(t))!==null&&e!==void 0?e:0}function Dn(r,n){var t=$(At),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(a===n||je[a].parent===n){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(h){i.e(h)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(h){t.e(h)}finally{t.f()}var l=1,u=$(At),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(c===n)break;l+=r.idsByKind[c].size}}catch(h){u.e(h)}finally{u.f()}r.nextId=l}function Ai(r,n,t){var e=r.nextId++;return r.idsByKind[n].set(t,e),r.lookup[e]={kind:n,key:t},e}function Ri(r,n,t){for(var e=0,a=Nn(n);e<a.length;e++){var i=a[e],s=r.idsByKind[i].get(t);s!==void 0&&(r.lookup[s]=null,r.idsByKind[i].delete(t))}}function wh(r,n){var t=$(At),e;try{for(t.s();!(e=t.n()).done;){var a=e.value;if(je[a].parent!==null){var i=$(r.idsByKind[a].values()),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;r.lookup[o]=null}}catch(x){i.e(x)}finally{i.f()}r.idsByKind[a]=new Map}}}catch(x){t.e(x)}finally{t.f()}r.nextId=1;var l=$(At),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;if(je[d].parent===null){var c=$(r.idsByKind[d].values()),h;try{for(c.s();!(h=c.n()).done;){var f=h.value;f>=r.nextId&&(r.nextId=f+1)}}catch(x){c.e(x)}finally{c.f()}}}}catch(x){l.e(x)}finally{l.f()}var p=$(At),_;try{for(p.s();!(_=p.n()).done;){var m=_.value,g=je[m];if(!(g.parent===null||!g.isEnabled(n))){var b=$(r.idsByKind[g.parent].keys()),y;try{for(b.s();!(y=b.n()).done;){var v=y.value;r.idsByKind[m].set(v,r.nextId),r.lookup[r.nextId]={kind:m,key:v},r.nextId++}}catch(x){b.e(x)}finally{b.f()}}}}catch(x){p.e(x)}finally{p.f()}}function Ah(r,n){var t=$(At),e;try{for(t.s();!(e=t.n()).done;){var a=e.value,i=r[a],s=n[a];if(i!==s){if(i.size!==s.size)return!1;var o=$(i),l;try{for(o.s();!(l=o.n()).done;){var u=De(l.value,2),d=u[0],c=u[1];if(s.get(d)!==c)return!1}}catch(h){o.e(h)}finally{o.f()}}}}catch(h){t.e(h)}finally{t.f()}return!0}function Di(r,n,t){je[n.kind].setHover(r,n.key,t)}function Rh(r,n){return je[n.kind].getCursor(r,n.key)}function un(r,n){return"".concat(n).concat(je[r].eventSuffix)}function dn(r,n){return Y(Y({},n),{},I({},je[r.kind].payloadKey,r.key))}function Dh(r,n,t){var e=je[n.kind].resolveForVerb;return e?e(n,t,r):n}function Ch(r,n){var t=je[n.kind].isHitValid;return t?t(r,n.key):!0}function Nn(r){return At.filter(function(n){return n===r||je[n].parent===r})}function is(r,n,t){return n&&(n=Dh(r,n,t)),n&&!Ch(r,n)&&(n=null),n}function Tr(r,n,t){var e=t==="wheel"?r.stateManager.hovered:r.getHitAtPosition(n);return is(r,e,t)}function kh(r,n){return!r||!n?r===n:r.kind===n.kind&&r.key===n.key}function os(r,n,t){var e={event:t,preventSigmaDefault:function(){return t.preventSigmaDefault()}},a=r.dragManager.session,i=a?{kind:"node",key:a.node}:is(r,n,"enter"),s=r.stateManager,o=s.hovered;kh(o,i)||(o&&(Di(r,o,!1),r.emit(un(o.kind,"leave"),dn(o,e))),s.setHovered(i),i&&(Di(r,i,!0),r.emit(un(i.kind,"enter"),dn(i,e))),r.updateContainerCursor())}function Lh(r,n,t,e){e.handleResize=function(){return r.scheduleRefresh()},window.addEventListener("resize",e.handleResize),e.handleMove=function(i){r.hoverResolver.pointerMoved(yt(i))},e.handleMoveBody=function(i){var s=yt(i),o=r.dragManager;if(o.pendingNode&&!o.session){var l=r.nodeStyleAnalysis,u=l.xAttribute,d=l.yAttribute,c=r.settings;o.start(o.pendingNode,s,c.getDraggedNodes,u||"x",d||"y"),o.pendingNode=null}o.session&&(o.applyMove(s,r.settings.dragPositionToAttributes),r.emit("nodeDrag",{node:o.session.node,allDraggedNodes:o.session.allNodes,event:s}),s.preventSigmaDefault()),r.emit("moveBody",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})},e.handleLeave=function(i){var s=yt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}};r.hoverResolver.pointerLeft(),os(r,null,s),r.emit("leaveStage",o)},e.handleEnter=function(i){var s=yt(i);r.emit("enterStage",{event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}})};var a=function(s){return function(o){var l=yt(o),u={event:l,preventSigmaDefault:function(){return l.preventSigmaDefault()}},d=Tr(r,l,s);if(d){r.emit(un(d.kind,s),dn(d,u));return}r.emit("".concat(s,"Stage"),u)}};e.handleClick=a("click"),e.handleRightClick=a("rightClick"),e.handleDoubleClick=a("doubleClick"),e.handleWheel=a("wheel"),e.handleDown=function(i){var s=yt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=Tr(r,s,"down");if(l){l.kind==="node"&&r.settings.enableNodeDrag&&(r.dragManager.pendingNode=l.key),r.emit(un(l.kind,"down"),dn(l,o));return}r.emit("downStage",o)},e.handleUp=function(i){var s=yt(i),o={event:s,preventSigmaDefault:function(){return s.preventSigmaDefault()}},l=r.dragManager.end();l&&r.emit("nodeDragEnd",Y({node:l.node,allDraggedNodes:l.allNodes},o));var u=Tr(r,s,"up");if(u){r.emit(un(u.kind,"up"),dn(u,o));return}r.emit("upStage",o)},n.on("mousemove",e.handleMove),n.on("mousemovebody",e.handleMoveBody),n.on("click",e.handleClick),n.on("rightClick",e.handleRightClick),n.on("doubleClick",e.handleDoubleClick),n.on("wheel",e.handleWheel),n.on("mousedown",e.handleDown),n.on("mouseup",e.handleUp),n.on("mouseleave",e.handleLeave),n.on("mouseenter",e.handleEnter),t.on("touchdown",e.handleDown),t.on("touchdown",e.handleMove),t.on("touchup",e.handleUp),t.on("touchmove",e.handleMove),t.on("tap",e.handleClick),t.on("doubletap",e.handleDoubleClick),t.on("touchmove",e.handleMoveBody)}function Ph(r,n){var t=r.graph,e=new Set(["x","y","zIndex","type"]);n.eachNodeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=!s||s.some(function(l){return e.has(l)});r.refresh({partialGraph:{nodes:t.nodes()},skipIndexation:!o,schedule:!0})},n.eachEdgeAttributesUpdatedGraphUpdate=function(a){var i,s=(i=a.hints)===null||i===void 0?void 0:i.attributes,o=s&&["zIndex","type"].some(function(l){return s?.includes(l)});r.refresh({partialGraph:{edges:t.edges()},skipIndexation:!o,schedule:!0})},n.addNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.updateNodeGraphUpdate=function(a){r.refresh({partialGraph:{nodes:[a.key]},skipIndexation:!1,schedule:!0})},n.dropNodeGraphUpdate=function(a){r.removeNode(a.key),r.scheduleProcess()},n.addEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]),r.edgeGroups.register(i);var s=r.edgeGroups.getSiblings(i);r.refresh({partialGraph:{edges:[i].concat(ce(s))},schedule:!0})},n.updateEdgeGraphUpdate=function(a){r.refresh({partialGraph:{edges:[a.key]},skipIndexation:!1,schedule:!0})},n.dropEdgeGraphUpdate=function(a){var i=a.key;r.markNodesDirty([a.source,a.target]);var s=r.edgeGroups.getSiblings(i);r.edgeGroups.unregister(i),r.removeEdge(i);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;r.addEdge(u)}}catch(d){o.e(d)}finally{o.f()}r.scheduleProcess()},n.clearEdgesGraphUpdate=function(){r.clearEdgeState(),r.clearEdgeIndices(),r.refresh({schedule:!0})},n.clearGraphUpdate=function(){r.clearEdgeState(),r.clearNodeState(),r.clearEdgeIndices(),r.clearNodeIndices(),r.refresh({schedule:!0})},t.on("nodeAdded",n.addNodeGraphUpdate),t.on("nodeDropped",n.dropNodeGraphUpdate),t.on("nodeAttributesUpdated",n.updateNodeGraphUpdate),t.on("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),t.on("edgeAdded",n.addEdgeGraphUpdate),t.on("edgeDropped",n.dropEdgeGraphUpdate),t.on("edgeAttributesUpdated",n.updateEdgeGraphUpdate),t.on("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),t.on("edgesCleared",n.clearEdgesGraphUpdate),t.on("cleared",n.clearGraphUpdate)}function Ih(r,n){r.removeListener("nodeAdded",n.addNodeGraphUpdate),r.removeListener("nodeDropped",n.dropNodeGraphUpdate),r.removeListener("nodeAttributesUpdated",n.updateNodeGraphUpdate),r.removeListener("eachNodeAttributesUpdated",n.eachNodeAttributesUpdatedGraphUpdate),r.removeListener("edgeAdded",n.addEdgeGraphUpdate),r.removeListener("edgeDropped",n.dropEdgeGraphUpdate),r.removeListener("edgeAttributesUpdated",n.updateEdgeGraphUpdate),r.removeListener("eachEdgeAttributesUpdated",n.eachEdgeAttributesUpdatedGraphUpdate),r.removeListener("edgesCleared",n.clearEdgesGraphUpdate),r.removeListener("cleared",n.clearGraphUpdate)}var Fh={x:.5,y:.5,angle:0,ratio:1},Nh=8,Gh=.001;function zh(r){var n=r.coords,t=r.nodeData,e=r.dimensions,a=r.stagePadding,i=r.zoomToSizeRatioFunction,s=r.itemSizesReference,o=r.fitLabels,l=r.nodeLabelBox,u=Object.keys(n);if(!u.length)return r.extent;for(var d=i(1)||1,c=s==="positions",h=e.width,f=e.height,p=r.extent,_=0;_<Nh;_++){for(var m=Pr(p),g={width:p.x[1]-p.x[0]||1,height:p.y[1]-p.y[0]||1},b=Tt(Fh,e,g,a),y=Ci(b,m({x:0,y:0}),h,f),v=Ci(b,m({x:1,y:0}),h,f),x=Math.hypot(v.x-y.x,v.y-y.y)||1,T=1/0,A=-1/0,w=1/0,R=-1/0,D=0,G=u.length;D<G;D++){var k=u[D],S=t[k],N=S.size/d*(c?x:1),z=-N,P=N,E=-N,L=N;if(o){var F=l(S,N);F&&(F.minX<z&&(z=F.minX),F.maxX>P&&(P=F.maxX),F.minY<E&&(E=F.minY),F.maxY>L&&(L=F.maxY))}var M=n[k],V=M.x,H=M.y;T=Math.min(T,V+z/x),A=Math.max(A,V+P/x),w=Math.min(w,H-L/x),R=Math.max(R,H-E/x)}var U={x:[T,A],y:[w,R]},q=Math.max(U.x[1]-U.x[0],U.y[1]-U.y[0])||1,W=Math.max(Math.abs(U.x[0]-p.x[0]),Math.abs(U.x[1]-p.x[1]),Math.abs(U.y[0]-p.y[0]),Math.abs(U.y[1]-p.y[1]));if(p=U,W/q<Gh)break}return p}function Ci(r,n,t,e){var a=cn(r,n);return{x:(1+a.x)*t/2,y:(1-a.y)*e/2}}var Mh=typeof navigator<"u"&&/Mac|iP(hone|ad|od)/.test(navigator.platform),Wh=1500,Bh=`.sigma-gesture-hint {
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
}`;function ki(r){var n,t,e=hn("style");e.textContent=r,document.head.appendChild(e);var a=((n=(t=e.sheet)===null||t===void 0?void 0:t.cssRules.length)!==null&&n!==void 0?n:0)>0;return e.remove(),a}var xt=null;function Oh(){return xt===null&&(xt=Bh,ki("@scope {}")&&(xt=`@scope {
`.concat(xt,`
}`)),ki("@layer sigma-gesture-hint {}")&&(xt=`@layer sigma-gesture-hint {
`.concat(xt,`
}`))),xt}var Uh=(function(){function r(n){xe(this,r),I(this,"hideTimeout",null),this.styleElement=hn("style"),this.styleElement.textContent=Oh(),n.appendChild(this.styleElement),this.element=hn("div",{opacity:"0"},{class:"sigma-gesture-hint"}),n.appendChild(this.element)}return _e(r,[{key:"show",value:function(t,e){var a=this,i=t==="touch"?e.sharedGestureTouchMessage:Mh?e.sharedGestureAppleWheelMessage:e.sharedGestureWheelMessage;i&&(this.element.textContent=i,this.element.style.opacity="1",typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.hideTimeout=window.setTimeout(function(){a.hideTimeout=null,a.element.style.opacity="0"},Wh))}},{key:"kill",value:function(){typeof this.hideTimeout=="number"&&clearTimeout(this.hideTimeout),this.styleElement.remove(),this.element.remove()}}])})(),jh=(function(){function r(n){xe(this,r),I(this,"readBuffer",null),I(this,"fence",null),I(this,"result",new Uint8Array(4)),I(this,"generation",0),I(this,"readGeneration",0),I(this,"lastEvent",null),I(this,"active",!1),I(this,"dirty",!1),I(this,"rafId",null),I(this,"killed",!1),this.options=n}return _e(r,[{key:"pointerMoved",value:function(t){this.lastEvent=t,this.active=!0,!this.options.isRenderPending()&&this.request()}},{key:"pointerLeft",value:function(){this.active=!1,this.dirty=!1}},{key:"frameRendered",value:function(){this.request()}},{key:"invalidate",value:function(){this.generation++}},{key:"request",value:function(){if(!(this.killed||!this.active||!this.lastEvent)){if(this.fence){this.dirty=!0;return}this.startRead()}}},{key:"startRead",value:function(){var t=this.options,e=t.gl,a=t.getFrameBuffer,i=t.getPixelRatio,s=t.getDownSizingRatio;this.readGeneration=this.generation;var o=this.lastEvent,l=mo(e,o.x,o.y,i(),s()),u=De(l,2),d=u[0],c=u[1];this.readBuffer||(this.readBuffer=e.createBuffer()),e.bindFramebuffer(e.FRAMEBUFFER,a()),e.bindBuffer(e.PIXEL_PACK_BUFFER,this.readBuffer),e.bufferData(e.PIXEL_PACK_BUFFER,4,e.STREAM_READ),e.readPixels(d,c,1,1,e.RGBA,e.UNSIGNED_BYTE,0),e.bindBuffer(e.PIXEL_PACK_BUFFER,null),e.bindFramebuffer(e.FRAMEBUFFER,null),this.fence=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0),e.flush(),this.schedulePoll(o)}},{key:"schedulePoll",value:function(t){var e=this;this.rafId=requestAnimationFrame(function(){e.rafId=null,e.poll(t)})}},{key:"poll",value:function(t){var e=this.options,a=e.gl,i=e.onIndex;if(!(this.killed||!this.fence)){var s=a.clientWaitSync(this.fence,0,0);if(s===a.TIMEOUT_EXPIRED){this.schedulePoll(t);return}if(a.deleteSync(this.fence),this.fence=null,s!==a.WAIT_FAILED&&this.readGeneration===this.generation){a.bindBuffer(a.PIXEL_PACK_BUFFER,this.readBuffer),a.getBufferSubData(a.PIXEL_PACK_BUFFER,0,this.result),a.bindBuffer(a.PIXEL_PACK_BUFFER,null);var o=De(this.result,4),l=o[0],u=o[1],d=o[2],c=o[3];this.active&&i(xo(l,u,d,c),t)}this.dirty&&(this.dirty=!1,this.active&&this.lastEvent&&!this.options.isRenderPending()&&this.startRead())}}},{key:"reset",value:function(){this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null,this.fence=null,this.readBuffer=null,this.dirty=!1}},{key:"kill",value:function(){this.killed=!0,this.rafId!==null&&cancelAnimationFrame(this.rafId),this.rafId=null;var t=this.options.gl;this.fence&&t.deleteSync(this.fence),this.fence=null,this.readBuffer&&t.deleteBuffer(this.readBuffer),this.readBuffer=null}}])})(),Li=(function(){function r(n,t){xe(this,r),this.key=n,this.size=t}return _e(r,null,[{key:"compare",value:function(t,e){return t.size>e.size?-1:t.size<e.size||t.key>e.key?1:-1}}])})(),Cn=(function(){function r(){xe(this,r),I(this,"width",0),I(this,"height",0),I(this,"cellSize",0),I(this,"columns",0),I(this,"rows",0),I(this,"cells",{})}return _e(r,[{key:"resizeAndClear",value:function(t,e){this.width=t.width,this.height=t.height,this.cellSize=e,this.columns=Math.ceil(t.width/e),this.rows=Math.ceil(t.height/e),this.cells={}}},{key:"getIndex",value:function(t){var e=Math.floor(t.x/this.cellSize),a=Math.floor(t.y/this.cellSize);return a*this.columns+e}},{key:"add",value:function(t,e,a){var i=new Li(t,e),s=this.getIndex(a),o=this.cells[s];o||(o=[],this.cells[s]=o),o.push(i)}},{key:"organize",value:function(){for(var t in this.cells){var e=this.cells[t];e.sort(Li.compare)}}},{key:"getLabelsToDisplay",value:function(t,e,a){var i=this.cellSize*this.cellSize,s=i/t/t,o=s*e/i,l=Math.ceil(o),u=[];if(a)for(var d=Math.max(0,Math.floor(a.x1/this.cellSize)),c=Math.min(this.columns-1,Math.floor(a.x2/this.cellSize)),h=Math.max(0,Math.floor(a.y1/this.cellSize)),f=Math.min(this.rows-1,Math.floor(a.y2/this.cellSize)),p=h;p<=f;p++)for(var _=d;_<=c;_++){var m=p*this.columns+_,g=this.cells[m];if(g)for(var b=0;b<Math.min(l,g.length);b++)u.push(g[b].key)}else for(var y in this.cells)for(var v=this.cells[y],x=0;x<Math.min(l,v.length);x++)u.push(v[x].key);return u}}])})();function Hh(r){var n=r.graph,t=r.hoveredNode,e=r.highlightedNodes,a=r.displayedNodeLabels,i=new Set,s=new Set(e);t&&s.add(t);var o=$(s),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;n.hasNode(u)&&n.forEachEdge(u,function(f){i.add(f)})}}catch(f){o.e(f)}finally{o.f()}var d=$(a),c;try{var h=function(){var p=c.value;if(s.has(p))return 1;n.forEachEdge(p,function(_,m,g,b){var y=g===p?b:g;a.has(y)&&i.add(_)})};for(d.s();!(c=d.n()).done;)h()}catch(f){d.e(f)}finally{d.f()}return Array.from(i)}var Pt=150,It=50,$h={both:0,node:1,label:2},Vh={over:0,above:1,below:2,auto:3},Pi=12,qh=3,Xh=(function(){function r(n){xe(this,r),I(this,"labelGrid",new Cn),I(this,"edgeAnchorGrid",new Cn),I(this,"displayedNodeLabels",new Set),I(this,"displayedEdgeLabels",new Set),I(this,"edgeLabelCandidates",[]),I(this,"renderedNodeLabels",new Set),I(this,"labelSizeCache",new Map),I(this,"framePassPoints",new Float32Array(0)),I(this,"labelsDirty",!0),this.internals=n}return _e(r,[{key:"resetFrame",value:function(){this.displayedNodeLabels=new Set,this.renderedNodeLabels=new Set,this.labelSizeCache.clear()}},{key:"clearEdgeLabels",value:function(){this.displayedEdgeLabels=new Set}},{key:"resetLabelGrid",value:function(){this.labelGrid=new Cn,this.edgeAnchorGrid=new Cn}},{key:"processWebGLLabels",value:function(t){for(var e,a=this.internals,i=a.labelProgram,s=a.primitives,o=a.nodeDataCache,l=(s==null||(e=s.nodes)===null||e===void 0||(e=e.label)===null||e===void 0||(e=e.font)===null||e===void 0?void 0:e.family)||"sans-serif",u=new Map,d=0,c=t.length;d<c;d++){var h=t[d],f=o[h];if(!(f.visibility==="hidden"||!f.label)){var p=f.labelFont||l,_=u.get(p);_?_.push(f.label):u.set(p,[f.label])}}var m=$(u),g;try{for(m.s();!(g=m.n()).done;){var b=De(g.value,2),y=b[0],v=b[1],x=yr(y),T=x.family,A=x.weight,w=x.style,R=i.registerFont(T,A,w);i.ensureGlyphsReady(v,R)}}catch(D){m.e(D)}finally{m.f()}}},{key:"measureNodeLabel",value:function(t){var e,a;if(!t.label)return{width:0,height:0,textHeight:0};var i=this.internals,s=i.labelProgram,o=i.primitives,l=(e=t.labelSize)!==null&&e!==void 0?e:14,u=t.labelFont||(o==null||(a=o.nodes)===null||a===void 0||(a=a.label)===null||a===void 0||(a=a.font)===null||a===void 0?void 0:a.family)||"sans-serif",d="".concat(t.label,"|").concat(l,"|").concat(u);if(this.labelSizeCache.has(d))return this.labelSizeCache.get(d);var c=yr(u),h=c.family,f=c.weight,p=c.style,_=s.registerFont(h,f,p),m=s.measureLabel(t.label,l,_);return this.labelSizeCache.set(d,m),m}},{key:"nodeLabelBox",value:function(t,e){var a,i,s,o,l;if(t.visibility==="hidden"||t.labelVisibility==="hidden")return null;var u=this.measureNodeLabel(t),d=u.width,c=u.height,h=u.textHeight;if(!d)return null;var f=(a=(i=this.internals.primitives)===null||i===void 0||(i=i.nodes)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:fn,p=e+f,_=t.labelBackgroundColor?(s=t.labelBackgroundPadding)!==null&&s!==void 0?s:oi:0,m=d/2,g=c/2,b=m+_,y=g+_,v=h/2,x=0,T=0;switch((o=t.labelPosition)!==null&&o!==void 0?o:"right"){case"left":x=-(p+m);break;case"above":T=-(p+v);break;case"below":T=p+v;break;case"over":break;default:x=p+m}var A=(l=t.labelAngle)!==null&&l!==void 0?l:0,w=po({x,y:T},A),R=w.x,D=w.y,G=Math.abs(Math.cos(A)),k=Math.abs(Math.sin(A)),S=G*b+k*y,N=k*b+G*y;return{minX:R-S,maxX:R+S,minY:D-N,maxY:D+N}}},{key:"computeDisplayedNodeLabels",value:function(){var t=this.internals.getCameraState(),e=this.internals.getDimensions(),a=e.width,i=e.height,s=this.internals.viewportToFramedGraph({x:-Pt,y:-It}),o=this.internals.viewportToFramedGraph({x:a+Pt,y:-It}),l=this.internals.viewportToFramedGraph({x:-Pt,y:i+It}),u=this.internals.viewportToFramedGraph({x:a+Pt,y:i+It}),d=Math.min(s.x,o.x,l.x,u.x),c=Math.max(s.x,o.x,l.x,u.x),h=Math.min(s.y,o.y,l.y,u.y),f=Math.max(s.y,o.y,l.y,u.y),p=Tt({x:.5,y:.5,ratio:1,angle:0},{width:a,height:i},this.internals.getGraphDimensions(),this.internals.getStagePadding()),_=function(F){var M=cn(p,F);return{x:(1+M.x)*a/2,y:(1-M.y)*i/2}},m=_({x:d,y:h}),g=_({x:c,y:h}),b=_({x:d,y:f}),y=_({x:c,y:f}),v={x1:Math.min(m.x,g.x,b.x,y.x),y1:Math.min(m.y,g.y,b.y,y.y),x2:Math.max(m.x,g.x,b.x,y.x),y2:Math.max(m.y,g.y,b.y,y.y)},x=this.internals,T=x.settings,A=x.nodeDataCache,w=x.nodesWithForcedLabels,R=this.labelGrid.getLabelsToDisplay(t.ratio,T.labelDensity,v);ti(R,w);for(var D=0,G=R.length;D<G;D++){var k=R[D],S=A[k];if(!this.displayedNodeLabels.has(k)&&!(S.visibility==="hidden"||S.labelVisibility==="hidden")&&S.label&&!(S.x<d||S.x>c||S.y<h||S.y>f)){var N=this.internals.framedGraphToViewport(S),z=N.x,P=N.y,E=this.internals.scaleSize(S.size);!St(S)&&E<T.labelRenderedSizeThreshold||z<-Pt-E||z>a+Pt+E||P<-It-E||P>i+It+E||this.displayedNodeLabels.add(k)}}}},{key:"buildFramePassPoints",value:function(){var t=this.internals,e=t.nodeDataCache,a=t.nodeDataTexture;if(!a)return{data:this.framePassPoints,count:0};var i=this.displayedNodeLabels.size*3;this.framePassPoints.length<i&&(this.framePassPoints=new Float32Array(i));var s=this.framePassPoints,o=0,l=$(this.displayedNodeLabels),u;try{for(l.s();!(u=l.n()).done;){var d,c,h=u.value,f=e[h];if(f){var p=a.getIndex(h);p<0||(s[o*3]=p,s[o*3+1]=(d=on[f.labelPosition||ft.labelPosition])!==null&&d!==void 0?d:0,s[o*3+2]=(c=f.labelAngle)!==null&&c!==void 0?c:0,o++)}}}catch(_){l.e(_)}finally{l.f()}return{data:s,count:o}}},{key:"renderWebGLLabels",value:function(t,e){var a=this.internals,i=a.nodeDataCache,s=a.labelProgram,o=a.primitives,l=a.nodeDataTexture,u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value;if(!this.renderedNodeLabels.has(h)){var f=i[h];e&&f.labelDepth!==e||(this.renderedNodeLabels.add(h),u.push(h))}}}catch(ne){d.e(ne)}finally{d.f()}if(u.length!==0){if(this.labelsDirty){for(var p,_,m,g=0,b=0,y=u.length;b<y;b++){var v=i[u[b]];g+=v.label.length}s.reallocate(g);for(var x=14,T=(p=o==null||(_=o.nodes)===null||_===void 0||(_=_.label)===null||_===void 0?void 0:_.margin)!==null&&p!==void 0?p:fn,A=ft.labelPosition,w=(o==null||(m=o.nodes)===null||m===void 0||(m=m.label)===null||m===void 0||(m=m.font)===null||m===void 0?void 0:m.family)||"sans-serif",R=new Map,D=0,G=0,k=u.length;G<k;G++){var S,N,z,P,E=u[G],L=i[E],F=L.labelFont||w,M=R.get(F);if(M===void 0){var V=yr(F),H=V.family,U=V.weight,q=V.style;M=s.registerFont(H,U,q),R.set(F,M)}var W={text:L.label,x:L.x,y:L.y,size:(S=L.labelSize)!==null&&S!==void 0?S:x,color:L.labelColor,nodeSize:L.size,margin:T,position:(N=L.labelPosition)!==null&&N!==void 0?N:A,hidden:!1,forceLabel:St(L),type:"default",zIndex:(z=L.zIndex)!==null&&z!==void 0?z:0,parentType:"node",parentKey:E,fontKey:M,labelAngle:(P=L.labelAngle)!==null&&P!==void 0?P:0,nodeIndex:l.getIndex(E)},ee=s.processLabel(E,D,W);D+=ee}s.invalidateBuffers()}s.render(t)}}},{key:"renderBackdrops",value:function(t,e){var a=this.internals,i=a.backdropProgram,s=a.nodeDataCache,o=a.nodesWithBackdrop,l=a.attachmentManager,u=a.pixelRatio,d=a.nodeDataTexture,c=[],h=$(o),f;try{for(h.s();!(f=h.n()).done;){var p,_=f.value,m=s[_];if(!(!m||m.visibility==="hidden")&&!(e&&m.depth!==e)){var g=(p=d?.getIndex(_))!==null&&p!==void 0?p:-1;g<0||c.push({key:_,nodeIndex:g})}}}catch(J){h.e(J)}finally{h.f()}if(c.length!==0){i.reallocate(c.length);for(var b=0;b<c.length;b++){var y,v,x,T,A,w,R,D,G=c[b],k=G.key,S=G.nodeIndex,N=s[k],z=this.displayedNodeLabels.has(k),P=z?this.measureNodeLabel(N):{width:0,height:0,textHeight:0},E=P.textHeight,L=P.width,F=P.height,M=0,V=0;if(z&&N.labelAttachment&&l){var H=l.getEntry(k,N.labelAttachment);if(H){var U=N.labelAttachmentPlacement||"below";if(U==="below"||U==="above"){var q=H.height/u;F+=q+_t,L=Math.max(L,H.width/u),V=U==="below"?(q+_t)/2:-(q+_t)/2}else{var W=H.width/u;L+=W+_t,F=Math.max(F,H.height/u),M=U==="right"?(W+_t)/2:-(W+_t)/2}}}var ee=N.backdropColor?wt(N.backdropColor):[255,255,255,255],ne=N.backdropShadowColor?wt(N.backdropShadowColor):[0,0,0,128],le=ee.map(function(J){return J/255}),ge=ne.map(function(J){return J/255}),oe=(y=N.backdropShadowBlur)!==null&&y!==void 0?y:12,te=(v=N.backdropPadding)!==null&&v!==void 0?v:6,se=N.backdropBorderColor?wt(N.backdropBorderColor):[0,0,0,0],ye=se.map(function(J){return J/255}),Q=(x=N.backdropBorderWidth)!==null&&x!==void 0?x:0,K=(T=N.backdropCornerRadius)!==null&&T!==void 0?T:0,B=(A=N.backdropLabelPadding)!==null&&A!==void 0?A:-1,fe=B<0?te:B,ve=(w=$h[(R=N.backdropArea)!==null&&R!==void 0?R:"both"])!==null&&w!==void 0?w:0,me={key:k,nodeIndex:S,label:N.label,labelWidth:L,labelHeight:F,textHeight:E,type:"default",position:N.labelPosition||ft.labelPosition,labelAngle:(D=N.labelAngle)!==null&&D!==void 0?D:0,backdropColor:le,backdropShadowColor:ge,backdropShadowBlur:oe,backdropPadding:te,backdropBorderColor:ye,backdropBorderWidth:Q,backdropCornerRadius:K,backdropLabelPadding:fe,backdropArea:ve,labelBoxOffset:[M,V]};i.processBackdrop(b,me)}i.invalidateBuffers(),i.render(t)}}},{key:"renderLabelBackgrounds",value:function(t,e){var a=this.internals,i=a.labelBackgroundProgram,s=a.nodeDataCache,o=a.nodeDataTexture,l=je.nodeLabel.writesPickingThisFrame(this.internals),u=[],d=$(this.displayedNodeLabels),c;try{for(d.s();!(c=d.n()).done;){var h=c.value,f=s[h];!f||f.visibility==="hidden"||e&&f.labelDepth!==e||!l&&!f.labelBackgroundColor||u.push(h)}}catch(S){d.e(S)}finally{d.f()}if(u.length!==0){i.reallocate(u.length);for(var p=0;p<u.length;p++){var _,m,g,b,y=u[p],v=s[y],x=(_=o?.getIndex(y))!==null&&_!==void 0?_:-1;if(!(x<0)){var T=this.measureNodeLabel(v),A=T.width,w=T.height,R=T.textHeight,D=Et(this.internals.pickingState,"nodeLabel",y)||Et(this.internals.pickingState,"node",y),G=v.labelBackgroundColor?at(v.labelBackgroundColor):at("transparent"),k={nodeIndex:x,id:Mn(D),color:G,labelWidth:A,labelHeight:w,textHeight:R,positionMode:(m=on[v.labelPosition||ft.labelPosition])!==null&&m!==void 0?m:0,labelAngle:(g=v.labelAngle)!==null&&g!==void 0?g:0,padding:(b=v.labelBackgroundPadding)!==null&&b!==void 0?b:oi};i.processLabelBackground(p,k)}}i.invalidateBuffers(),i.render(t)}}},{key:"cacheAttachments",value:function(t){var e=this.internals,a=e.attachmentManager,i=e.pixelRatio,s=e.nodeDataCache,o=e.nodesWithBackdrop,l=e.graph;if(a){var u=$(o),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;if(this.displayedNodeLabels.has(c)){var h=s[c];if(!(!h||h.visibility==="hidden")&&!(t&&h.depth!==t)&&h.labelAttachment){var f=l.getNodeAttributes(c),p=this.measureNodeLabel(h),_=p.width,m=p.height,g={node:c,attributes:f,pixelRatio:i,labelWidth:_,labelHeight:m};a.renderAttachment(c,h.labelAttachment,g)}}}}catch(b){u.e(b)}finally{u.f()}a.regenerateAtlas()}}},{key:"renderAttachments",value:function(t,e){var a=this.internals,i=a.attachmentManager,s=a.attachmentProgram,o=a.nodeDataCache,l=a.nodesWithBackdrop,u=a.pixelRatio,d=a.nodeDataTexture;if(!(!i||!s)){var c=0;s.reallocateAttachments(l.size);var h=$(l),f;try{for(h.s();!(f=h.n()).done;){var p,_,m,g,b=f.value;if(this.displayedNodeLabels.has(b)){var y=o[b];if(!(!y||y.visibility==="hidden")&&!(e&&y.labelDepth!==e)&&y.labelAttachment){var v=i.getEntry(b,y.labelAttachment);if(v){var x=(p=d?.getIndex(b))!==null&&p!==void 0?p:-1;if(!(x<0)){var T=this.measureNodeLabel(y),A=T.width,w=T.height,R=T.textHeight,D=(_=Sd[y.labelAttachmentPlacement||"below"])!==null&&_!==void 0?_:0;s.processAttachment(c,{nodeIndex:x,atlasX:v.x,atlasY:v.y,atlasW:v.width,atlasH:v.height,attachWidth:v.width/u,attachHeight:v.height/u,positionMode:(m=on[y.labelPosition||ft.labelPosition])!==null&&m!==void 0?m:0,attachmentPlacement:D,labelWidth:A,labelHeight:w,textHeight:R,labelAngle:(g=y.labelAngle)!==null&&g!==void 0?g:0}),c++}}}}}}catch(G){h.e(G)}finally{h.f()}c!==0&&(s.reallocateAttachments(c),i.bindTexture(da),s.invalidateBuffers(),s.render(t))}}},{key:"computeDisplayedEdgeLabels",value:function(){var t=this.internals,e=t.graph,a=t.stateManager,i=t.settings,s=t.edgesWithForcedLabels,o=a.getHighlightedNodes(),l=i.edgeLabelAnchors==="allNodes"?new Set(this.edgeAnchorGrid.getLabelsToDisplay(this.internals.getCameraState().ratio,i.labelDensity)):this.displayedNodeLabels,u=a.hovered,d=Hh({graph:e,hoveredNode:u?.kind==="node"?u.key:null,displayedNodeLabels:l,highlightedNodes:o});ti(d,s),this.edgeLabelCandidates=d,this.displayedEdgeLabels=new Set}},{key:"filterEdgeLabelsForDepth",value:function(t){for(var e=this.internals,a=e.graph,i=e.nodeDataCache,s=e.edgeDataCache,o=[],l=new Set,u=0,d=this.edgeLabelCandidates.length;u<d;u++){var c=this.edgeLabelCandidates[u];if(!l.has(c)){l.add(c);var h=a.extremities(c),f=i[h[0]],p=i[h[1]],_=s[c];!_||!f||!p||_.visibility==="hidden"||_.labelVisibility==="hidden"||f.visibility==="hidden"||p.visibility==="hidden"||t&&_.labelDepth!==t||_.label&&o.push(c)}}return o}},{key:"renderEdgeLabels",value:function(t,e){var a=this.internals,i=a.graph,s=a.nodeDataCache,o=a.edgeDataCache,l=a.primitives,u=a.edgeLabelProgram,d=a.nodeDataTexture,c=a.edgeDataTexture;if(u){var h=this.filterEdgeLabelsForDepth(e),f=$(h),p;try{for(f.s();!(p=f.n()).done;){var _=p.value;this.displayedEdgeLabels.add(_)}}catch(W){f.e(W)}finally{f.f()}if(h.length!==0){if(this.labelsDirty){var m,g,b=0,y=$(h),v;try{for(y.s();!(v=y.n()).done;){var x=v.value;b+=o[x].label.length}}catch(W){y.e(W)}finally{y.f()}u.reallocate(b);var T=(m=l==null||(g=l.edges)===null||g===void 0||(g=g.label)===null||g===void 0?void 0:g.margin)!==null&&m!==void 0?m:5,A="over",w=0,R=$(h),D;try{for(R.s();!(D=R.n()).done;){var G,k,S=D.value,N=i.extremities(S),z=N[0],P=N[1],E=s[z],L=s[P],F=o[S],M=d.getIndex(z),V=d.getIndex(P),H=c.getIndex(S),U={text:F.label,x:(E.x+L.x)/2,y:(E.y+L.y)/2,size:Pi,color:F.labelColor,nodeSize:0,nodeIndex:-1,margin:T,position:(G=F.labelPosition)!==null&&G!==void 0?G:A,hidden:!1,forceLabel:St(F),type:"default",zIndex:(k=F.zIndex)!==null&&k!==void 0?k:0,parentType:"edge",parentKey:S,fontKey:"",labelAngle:0,sourceX:E.x,sourceY:E.y,targetX:L.x,targetY:L.y,sourceSize:E.size,targetSize:L.size,sourceShape:E.shape||"circle",targetShape:L.shape||"circle",edgeSize:F.size,offset:0,edgeAttributes:F,sourceNodeIndex:M,targetNodeIndex:V,edgeIndex:H},q=u.processEdgeLabel(S,w,U);w+=q}}catch(W){R.e(W)}finally{R.f()}u.invalidateBuffers()}u.render(t)}}}},{key:"renderEdgeLabelBackgrounds",value:function(t,e){var a,i,s=this.internals,o=s.edgeLabelBackgroundProgram,l=s.edgeLabelProgram,u=s.edgeDataCache,d=s.primitives,c=s.edgeDataTexture;if(!(!c||!l||!o)){var h=je.edgeLabel.writesPickingThisFrame(this.internals),f=(a=d==null||(i=d.edges)===null||i===void 0||(i=i.label)===null||i===void 0?void 0:i.margin)!==null&&a!==void 0?a:5,p="over",_=this.filterEdgeLabelsForDepth(e),m=[],g=$(_),b;try{for(g.s();!(b=g.n()).done;){var y=b.value;!h&&!u[y].labelBackgroundColor||m.push(y)}}catch(E){g.e(E)}finally{g.f()}if(m.length!==0){o.reallocate(m.length);for(var v=0;v<m.length;v++){var x,T,A,w=m[v],R=u[w],D=R.label,G=l.measureLabelAtlasWidth(D),k=(x=R.labelPosition)!==null&&x!==void 0?x:p,S=typeof k=="string"&&(T=Vh[k])!==null&&T!==void 0?T:0,N=Et(this.internals.pickingState,"edgeLabel",w)||Et(this.internals.pickingState,"edge",w),z=R.labelBackgroundColor?at(R.labelBackgroundColor):at("transparent"),P={edgeIndex:c.getIndex(w),baseFontSize:Pi,totalTextWidth:G,positionMode:S,margin:f,padding:(A=R.labelBackgroundPadding)!==null&&A!==void 0?A:qh,color:z,id:Mn(N),edgeAttributes:R};o.processEdgeLabelBackground(v,w,P)}o.invalidateBuffers(),o.render(t)}}}}])})(),Yh=(function(){function r(n,t,e,a){xe(this,r),I(this,"nodeStates",new Map),I(this,"edgeStates",new Map),I(this,"hovered",null),I(this,"dirtyNodes",new Set),I(this,"dirtyEdges",new Set),I(this,"graphStateChanged",!1),I(this,"graphStateFlagsDirty",!1),this.scheduleRefresh=n,this.customNodeStateDefaults=t,this.customEdgeStateDefaults=e,this.customGraphStateDefaults=a,this.graphState=qa(a)}return _e(r,[{key:"getNodeState",value:function(t){t=""+t;var e=this.nodeStates.get(t);return e||(e=Wu(this.customNodeStateDefaults),this.nodeStates.set(t,e)),e}},{key:"getEdgeState",value:function(t){t=""+t;var e=this.edgeStates.get(t);return e||(e=Bu(this.customEdgeStateDefaults),this.edgeStates.set(t,e)),e}},{key:"getGraphState",value:function(){return this.flushGraphStateFlags(),this.graphState}},{key:"getHighlightedNodes",value:function(){var t=new Set,e=$(this.nodeStates),a;try{for(e.s();!(a=e.n()).done;){var i=De(a.value,2),s=i[0],o=i[1];o.isHighlighted&&t.add(s)}}catch(l){e.e(l)}finally{e.f()}return t}},{key:"setNodeState",value:function(t,e){t=""+t;var a=this.getNodeState(t);if(Jt(a,e)){var i=Y(Y({},a),e);this.nodeStates.set(t,i),this.dirtyNodes.add(t),this.updateHoveredNodeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setEdgeState",value:function(t,e){t=""+t;var a=this.getEdgeState(t);if(Jt(a,e)){var i=Y(Y({},a),e);this.edgeStates.set(t,i),this.dirtyEdges.add(t),this.updateHoveredEdgeTracking(t,a,i),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}}},{key:"setGraphState",value:function(t){if(Jt(this.graphState,t)){var e=Y(Y({},this.graphState),t);e.isIdle=!e.isPanning&&!e.isZooming&&!e.isDragging,this.graphState=e,this.graphStateChanged=!0,this.scheduleRefresh()}}},{key:"setNodesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getNodeState(o);if(Jt(l,e)){var u=Y(Y({},l),e);this.nodeStates.set(o,u),this.dirtyNodes.add(o),this.updateHoveredNodeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"setEdgesState",value:function(t,e){var a=!1,i=$(t),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;o=""+o;var l=this.getEdgeState(o);if(Jt(l,e)){var u=Y(Y({},l),e);this.edgeStates.set(o,u),this.dirtyEdges.add(o),this.updateHoveredEdgeTracking(o,l,u),a=!0}}}catch(d){i.e(d)}finally{i.f()}a&&(this.graphStateFlagsDirty=!0,this.scheduleRefresh())}},{key:"markNodesDirty",value:function(t){var e=$(t),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;this.dirtyNodes.add(i)}}catch(s){e.e(s)}finally{e.f()}this.scheduleRefresh()}},{key:"removeNode",value:function(t){this.nodeStates.delete(t),this.dirtyNodes.delete(t),this.clearHoveredFor("node",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"removeEdge",value:function(t){this.edgeStates.delete(t),this.dirtyEdges.delete(t),this.clearHoveredFor("edge",t),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"pruneNodes",value:function(t){var e=$(this.nodeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeNode(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"pruneEdges",value:function(t){var e=$(this.edgeStates.keys()),a;try{for(e.s();!(a=e.n()).done;){var i=a.value;t(i)||this.removeEdge(i)}}catch(s){e.e(s)}finally{e.f()}}},{key:"clearNodes",value:function(){this.nodeStates.clear(),this.dirtyNodes.clear(),this.clearHoveredForKinds(Nn("node")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"clearEdges",value:function(){this.edgeStates.clear(),this.dirtyEdges.clear(),this.clearHoveredForKinds(Nn("edge")),this.graphStateFlagsDirty=!0,this.scheduleRefresh()}},{key:"resetGraphState",value:function(){this.graphState=qa(this.customGraphStateDefaults),this.graphStateChanged=!1,this.graphStateFlagsDirty=!1}},{key:"clearDirtyTracking",value:function(){this.dirtyNodes.clear(),this.dirtyEdges.clear(),this.graphStateChanged=!1}},{key:"setHovered",value:function(t){this.hovered=t}},{key:"clearHoveredFor",value:function(t,e){this.hovered&&this.hovered.key===e&&Nn(t).includes(this.hovered.kind)&&(this.hovered=null)}},{key:"clearHoveredForKinds",value:function(t){this.hovered&&t.includes(this.hovered.kind)&&(this.hovered=null)}},{key:"updateGraphStateFromNodes",value:function(){var t,e=!1,a=!1,i=!1,s=$(this.nodeStates),o;try{for(s.s();!(o=s.n()).done;){var l=De(o.value,2),u=l[1];if(u.isHovered&&(e=!0),u.isHighlighted&&(a=!0),u.isDragged&&(i=!0),e&&a&&i)break}}catch(c){s.e(c)}finally{s.f()}!e&&((t=this.hovered)===null||t===void 0?void 0:t.kind)==="edge"&&(e=!0);var d=!this.graphState.isPanning&&!this.graphState.isZooming&&!i;(this.graphState.hasHovered!==e||this.graphState.hasHighlighted!==a||this.graphState.isDragging!==i||this.graphState.isIdle!==d)&&(this.graphStateChanged=!0),this.graphState=Y(Y({},this.graphState),{},{hasHovered:e,hasHighlighted:a,isDragging:i,isIdle:d})}},{key:"updateGraphStateFromEdges",value:function(){var t,e=((t=this.hovered)===null||t===void 0?void 0:t.kind)==="node";if(!e){var a=$(this.edgeStates),i;try{for(a.s();!(i=a.n()).done;){var s=De(i.value,2),o=s[1];if(o.isHovered){e=!0;break}}}catch(l){a.e(l)}finally{a.f()}}this.graphState.hasHovered!==e&&(this.graphStateChanged=!0),this.graphState=Y(Y({},this.graphState),{},{hasHovered:e})}},{key:"flushGraphStateFlags",value:function(){this.graphStateFlagsDirty&&(this.updateGraphStateFromNodes(),this.updateGraphStateFromEdges(),this.graphStateFlagsDirty=!1)}},{key:"updateHoveredNodeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="node"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getNodeState(o);this.nodeStates.set(o,Y(Y({},l),{},{isHovered:!1})),this.dirtyNodes.add(o)}this.hovered={kind:"node",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="node"&&this.hovered.key===t&&(this.hovered=null)}},{key:"updateHoveredEdgeTracking",value:function(t,e,a){var i;if(e.isHovered!==a.isHovered)if(a.isHovered){var s;if(((s=this.hovered)===null||s===void 0?void 0:s.kind)==="edge"&&this.hovered.key!==t){var o=this.hovered.key,l=this.getEdgeState(o);this.edgeStates.set(o,Y(Y({},l),{},{isHovered:!1})),this.dirtyEdges.add(o)}this.hovered={kind:"edge",key:t}}else((i=this.hovered)===null||i===void 0?void 0:i.kind)==="edge"&&this.hovered.key===t&&(this.hovered=null)}}])})(),Ii=1,Fi=2,Ni=3,Gi=4,Kh=(function(r){function n(t,e){var a,i,s,o,l,u=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};xe(this,n),l=Me(this,n),I(l,"nodeReducer",null),I(l,"edgeReducer",null),I(l,"stageCanvas",null),I(l,"mouseLayer",null),I(l,"gestureHint",null),I(l,"extraElements",{}),I(l,"webGLContext",null),I(l,"pickingFrameBuffer",null),I(l,"pickingTexture",null),I(l,"pickingDepthBuffer",null),I(l,"activeListeners",{}),I(l,"nodeVariableEntries",[]),I(l,"edgeVariableEntries",[]),I(l,"edgePathsByName",new Map),I(l,"nodeProgramIndex",{}),I(l,"edgeProgramIndex",{}),I(l,"edgeTextureIndexCache",{}),I(l,"nodeGraphCoords",{}),I(l,"nodeExtent",{x:[0,1],y:[0,1]}),I(l,"matrix",et()),I(l,"invMatrix",et()),I(l,"correctionRatio",1),I(l,"frameId",0),I(l,"customBBox",null),I(l,"gpuTimerExt",void 0),I(l,"activeGpuTimerQuery",null),I(l,"pendingGpuTimerQueries",[]),I(l,"normalizationFunction",Pr({x:[0,1],y:[0,1]})),I(l,"graphToViewportRatio",1),I(l,"pickingState",Eh()),I(l,"prevNodeVisibilities",{}),I(l,"width",0),I(l,"height",0),I(l,"autoRescaleFrozen",!1),I(l,"stylesDeclaration",null),I(l,"resolvedStageStyle",{}),I(l,"renderFrame",null),I(l,"contextLost",!1),I(l,"pendingProcess","full"),I(l,"needToRefreshState",!1),I(l,"checkEdgesEventsFrame",null),I(l,"edgeStyleAnalysis",{dependency:"static",xAttribute:null,yAttribute:null}),I(l,"depthLayers",ce(Lr)),I(l,"customLayerPrograms",new Map),I(l,"nodeShapeSlug",null),I(l,"sdfAtlas",null),I(l,"depthRanges",{nodes:{},edges:{}}),I(l,"nodeBaseDepth",{}),I(l,"edgeBaseDepth",{});var d=u.primitives,c=u.styles,h=u.settings,f=h===void 0?{}:h,p=u.nodeReducer,_=u.edgeReducer,m=u.customNodeState,g=u.customEdgeState,b=u.customGraphState;l.stateManager=new Yh(function(){return l.scheduleStateRefresh()},m,g,b);var y=d??Ku;l.stylesDeclaration=c?{nodes:(a=c.nodes)!==null&&a!==void 0?a:vr.nodes,edges:(i=c.edges)!==null&&i!==void 0?i:vr.edges,stage:c.stage}:vr,l.nodeReducer=p??null,l.edgeReducer=_??null;var v=Ya(l.stylesDeclaration.nodes);l.nodeReducer&&(v.dependency="graph-state"),l.edgeStyleAnalysis=Ya(l.stylesDeclaration.edges),l.edgeReducer&&(l.edgeStyleAnalysis.dependency="graph-state"),l.stylesDeclaration.stage&&(l.resolvedStageStyle=ei(l.stylesDeclaration.stage,l.stateManager.graphState));var x=rd(f);if(br(x),x.enableNodeDrag){var T=v.xAttribute,A=v.yAttribute;if((!T||!A)&&!x.dragPositionToAttributes)throw new Error('Sigma: `enableNodeDrag` is true but position attribute names could not be inferred from styles. Either use attribute bindings for x/y in your node styles (e.g. `x: { attribute: "x" }`), or provide a `dragPositionToAttributes` setting.')}if(nd(t),!(e instanceof HTMLElement))throw new Error("Sigma: container should be an html element.");l.container=e,l.edgeGroups=new Sh(t,function(L,F){for(var M=0;M<L.length;M++){var V=l.stateManager.getEdgeState(L[M]);V.parallelIndex=M,V.parallelCount=F}});var w=new Th(t,l.viewportToGraph.bind(l),l.setNodesState.bind(l),function(L,F){return l.emit(L,F)});if(l.depthLayers=(s=y.depthLayers)!==null&&s!==void 0?s:ce(Lr),!(c!=null&&c.nodes)&&!Cr.every(function(L){return l.depthLayers.includes(L)}))throw new Error("Sigma: depthLayers must include ".concat(Cr.join(", ")," for the built-in node styles."));if(!(c!=null&&c.edges)&&!kr.every(function(L){return l.depthLayers.includes(L)}))throw new Error("Sigma: depthLayers must include ".concat(kr.join(", ")," for the built-in edge styles."));l.itemBuckets={nodes:new mi(l.depthLayers),edges:new mi(l.depthLayers)},l.initWebGLContext(),l.mouseLayer=hn("div",{position:"absolute",touchAction:"none",userSelect:"none"},{class:"sigma-mouse"}),l.container.appendChild(l.mouseLayer),l.resolvedStageStyle.background&&(l.container.style.backgroundColor=l.resolvedStageStyle.background),l.resolvedStageStyle.cursor&&(l.container.style.cursor=l.resolvedStageStyle.cursor);var R=new sh(l.webGLContext),D=new bi(l.webGLContext,{channels:1}),G=new dh(l.webGLContext),k=new bi(l.webGLContext,{channels:4}),S=l.webGLContext,N=new jh({gl:S,getFrameBuffer:function(){return l.pickingFrameBuffer},getPixelRatio:function(){return l.internals.pixelRatio},getDownSizingRatio:function(){return l.internals.settings.pickingDownSizingRatio},isRenderPending:function(){return l.renderFrame!==null},onIndex:function(F,M){var V;return os(l.internals,(V=l.pickingState.lookup[F])!==null&&V!==void 0?V:null,M)}}),z=l.initPrograms(y,x),P=y==null||(o=y.nodes)===null||o===void 0?void 0:o.labelAttachments,E=null;return P&&Object.keys(P).length>0&&(E=new oh(S,P,function(){return l.scheduleRender()})),l.internals=Y(Y({nodeDataCache:{},edgeDataCache:{},nodesWithForcedLabels:new Set,nodesWithBackdrop:new Set,edgesWithForcedLabels:new Set,settings:x,primitives:y,pixelRatio:Ir(),graph:t,stateManager:l.stateManager,dragManager:w,hoverResolver:N,nodeStyleAnalysis:v,pickingState:l.pickingState},z),{},{attachmentManager:E,nodeDataTexture:R,nodeFrameTexture:D,edgeDataTexture:G,edgeFrameTexture:k,getDimensions:function(){return l.getDimensions()},getGraphDimensions:function(){return l.getGraphDimensions()},getStagePadding:function(){return l.getStagePadding()},getCameraState:function(){return l.camera.getState()},getHitAtPosition:function(F){return l.getHitAtPosition(F)},setNodeState:function(F,M){return l.setNodeState(F,M)},setEdgeState:function(F,M){return l.setEdgeState(F,M)},updateContainerCursor:function(){return l.updateContainerCursor()},scheduleRefresh:function(){return l.scheduleRefresh()},viewportToFramedGraph:function(F){return l.viewportToFramedGraph(F)},viewportToGraph:function(F){return l.viewportToGraph(F)},framedGraphToViewport:function(F){return l.framedGraphToViewport(F)},scaleSize:function(F){return l.scaleSize(F)},emit:function(F,M){return l.emit(F,M)}}),l.labelRenderer=new Xh(l.internals),l.resize(),l.initializeWebGLLabels(),l.camera=new _i,l.bindCameraHandlers(),l.mouseCaptor=new bh(l.mouseLayer,l),l.mouseCaptor.setSettings(l.internals.settings),l.touchCaptor=new _h(l.mouseLayer,l),l.touchCaptor.setSettings(l.internals.settings),l.bindEventHandlers(),l.bindGraphHandlers(),l.handleSettingsUpdate(),l.refresh(),l}return We(n,r),_e(n,[{key:"initializeWebGLLabels",value:function(){this.sdfAtlas=new Wt,this.sdfAtlas.registerFont({family:"sans-serif",weight:"normal",style:"normal"})}},{key:"resetWebGLTexture",value:function(){var e=this.webGLContext;if(!this.pickingFrameBuffer)return this;var a=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),i=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);e.bindFramebuffer(e.FRAMEBUFFER,this.pickingFrameBuffer),this.pickingTexture&&e.deleteTexture(this.pickingTexture);var s=e.createTexture();s&&(e.bindTexture(e.TEXTURE_2D,s),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,a,i,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,s,0),this.pickingTexture=s),this.pickingDepthBuffer&&e.deleteRenderbuffer(this.pickingDepthBuffer);var o=e.createRenderbuffer();return o&&(e.bindRenderbuffer(e.RENDERBUFFER,o),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,a,i),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,o),this.pickingDepthBuffer=o),e.bindFramebuffer(e.FRAMEBUFFER,null),this}},{key:"bindCameraHandlers",value:function(){var e=this;return this.activeListeners.camera=function(){e.refreshMatrices(),e.labelRenderer.labelsDirty=!0,e.scheduleRender()},this.activeListeners.cameraAnimationStart=function(a){var i=a.from,s=a.to;i.ratio!==s.ratio&&e.stateManager.setGraphState({isZooming:!0})},this.activeListeners.cameraAnimationEnd=function(){e.stateManager.setGraphState({isZooming:!1})},this.camera.on("updated",this.activeListeners.camera),this.camera.on("animationStart",this.activeListeners.cameraAnimationStart),this.camera.on("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"unbindCameraHandlers",value:function(){return this.camera.removeListener("updated",this.activeListeners.camera),this.camera.removeListener("animationStart",this.activeListeners.cameraAnimationStart),this.camera.removeListener("animationEnd",this.activeListeners.cameraAnimationEnd),this}},{key:"getHitAtPosition",value:function(e){var a;if(this.contextLost)return null;var i=this.webGLContext;i.bindFramebuffer(i.FRAMEBUFFER,this.pickingFrameBuffer);var s=gu(i,this.pickingFrameBuffer,e.x,e.y,this.internals.pixelRatio,this.internals.settings.pickingDownSizingRatio),o=xo.apply(void 0,ce(s));return(a=this.pickingState.lookup[o])!==null&&a!==void 0?a:null}},{key:"bindEventHandlers",value:function(){return Lh(this.internals,this.mouseCaptor,this.touchCaptor,this.activeListeners),this}},{key:"bindGraphHandlers",value:function(){var e=this;return Ph({graph:this.internals.graph,edgeGroups:this.edgeGroups,updateNode:this.updateNode.bind(this),removeNode:this.removeNode.bind(this),addEdge:this.addEdge.bind(this),updateEdge:this.updateEdge.bind(this),removeEdge:this.removeEdge.bind(this),clearEdgeState:this.clearEdgeState.bind(this),clearNodeState:this.clearNodeState.bind(this),clearEdgeIndices:this.clearEdgeIndices.bind(this),clearNodeIndices:this.clearNodeIndices.bind(this),refresh:this.refresh.bind(this),scheduleProcess:function(){e.pendingProcess="full",e.scheduleRender()},markNodesDirty:function(i){e.internals.nodeStyleAnalysis.dependency==="graph-state"&&e.stateManager.markNodesDirty(i)}},this.activeListeners),this}},{key:"unbindGraphHandlers",value:function(){Ih(this.internals.graph,this.activeListeners)}},{key:"getNodeShapeId",value:function(e){return this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&e.shape&&e.shape in this.internals.nodeShapeMap?this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[e.shape]]:In(e.shape||"circle")}},{key:"processNodes",value:function(){var e=this,a=this.internals.graph,i=this.internals.settings,s=this.getDimensions(),o=i.autoRescale,l=i.autoRescaleContent,u=this.nodeExtent;if(o===!1){var d=s.width,c=s.height;u={x:[-d/2,d/2],y:[-c/2,c/2]}}else(o!=="once"||!this.autoRescaleFrozen)&&(u=this.computeNodeExtent(),l!=="positions"&&!this.customBBox&&(u=zh({extent:u,coords:this.nodeGraphCoords,nodeData:this.internals.nodeDataCache,dimensions:s,stagePadding:this.getStagePadding(),zoomToSizeRatioFunction:i.zoomToSizeRatioFunction,itemSizesReference:i.itemSizesReference,fitLabels:l==="labels",nodeLabelBox:function(V,H){return e.labelRenderer.nodeLabelBox(V,H)}})),o==="once"&&(this.autoRescaleFrozen=!0));this.nodeExtent=u,this.normalizationFunction=Pr(this.customBBox||this.nodeExtent);var h=new _i,f=Tt(h.getState(),s,this.getGraphDimensions(),this.getStagePadding());this.labelRenderer.labelGrid.resizeAndClear(s,i.labelGridCellSize),this.labelRenderer.edgeAnchorGrid.resizeAndClear(s,i.labelGridCellSize);var p=i.renderEdgeLabels&&i.edgeLabelAnchors==="allNodes",_=!1;Dn(this.pickingState,"node");for(var m=a.nodes(),g=0,b=m.length;g<b;g++){var y=m[g],v=this.internals.nodeDataCache[y],x=this.nodeGraphCoords[y];v.x=x.x,v.y=x.y,this.normalizationFunction.applyTo(v),v.visibility!==this.prevNodeVisibilities[y]&&(_=!0),typeof v.label=="string"&&v.visibility!=="hidden"&&v.labelVisibility!=="hidden"&&this.labelRenderer.labelGrid.add(y,v.size,this.framedGraphToViewport(v,{matrix:f})),p&&v.visibility!=="hidden"&&this.labelRenderer.edgeAnchorGrid.add(y,v.size,this.framedGraphToViewport(v,{matrix:f}))}this.labelRenderer.labelGrid.organize(),this.labelRenderer.edgeAnchorGrid.organize(),this.nodeProgram.reallocate(m.length);var T=0;this.depthRanges.nodes={},this.nodeBaseDepth={};var A=this.internals.nodeDataCache,w=$(this.depthLayers),R;try{for(w.s();!(R=w.n()).done;){var D=R.value,G=this.itemBuckets.nodes.getSorted(D,function(M){return A[M].zIndex});if(G.length!==0){this.depthRanges.nodes[D]=[{offset:T,count:G.length}];var k=$(G),S;try{for(k.s();!(S=k.n()).done;){var N=S.value;this.nodeBaseDepth[N]=D,Ai(this.pickingState,"node",N),this.addNodeToProgram(N,T++)}}catch(M){k.e(M)}finally{k.f()}}}}catch(M){w.e(M)}finally{w.f()}this.nodeProgram.invalidateBuffers();for(var z=0,P=m.length;z<P;z++)this.prevNodeVisibilities[m[z]]=this.internals.nodeDataCache[m[z]].visibility;this.labelRenderer.processWebGLLabels(m);var E=$(this.customLayerPrograms.values()),L;try{for(E.s();!(L=E.n()).done;){var F=L.value.program;F.cacheData&&F.cacheData()}}catch(M){E.e(M)}finally{E.f()}return _}},{key:"processEdges",value:function(){var e=this.internals.graph,a=e.edges();this.edgeProgram.reallocate(a.length);var i=0;Dn(this.pickingState,"edge"),this.depthRanges.edges={},this.edgeBaseDepth={};var s=this.internals.edgeDataCache,o=$(this.depthLayers),l;try{for(o.s();!(l=o.n()).done;){var u=l.value,d=this.itemBuckets.edges.getSorted(u,function(p){return s[p].zIndex});if(d.length!==0){this.depthRanges.edges[u]=[{offset:i,count:d.length}];var c=$(d),h;try{for(c.s();!(h=c.n()).done;){var f=h.value;this.edgeBaseDepth[f]=u,Ai(this.pickingState,"edge",f),this.addEdgeToProgram(f,i++)}}catch(p){c.e(p)}finally{c.f()}}}}catch(p){o.e(p)}finally{o.f()}this.edgeProgram.invalidateBuffers()}},{key:"updateNodeDepthRanges",value:function(e,a,i){var s=this.nodeProgramIndex[e];s!==void 0&&(ri(this.depthRanges.nodes,a,s),ai(this.depthRanges.nodes,i,s))}},{key:"updateEdgeDepthRanges",value:function(e,a,i){var s=this.edgeProgramIndex[e];s!==void 0&&(ri(this.depthRanges.edges,a,s),ai(this.depthRanges.edges,i,s))}},{key:"handleSettingsUpdate",value:function(){var e=this,a=this.internals.settings;return this.camera.minRatio=a.minCameraRatio,this.camera.maxRatio=a.maxCameraRatio,this.camera.enabledZooming=a.enableCameraZooming,this.camera.enabledPanning=a.enableCameraPanning,this.camera.enabledRotation=a.enableCameraRotation,a.cameraPanBoundaries?this.camera.constrainState=function(i){return e.cleanCameraState(i,a.cameraPanBoundaries&&Ee(a.cameraPanBoundaries)==="object"?a.cameraPanBoundaries:{})}:this.camera.constrainState=null,this.camera.setState(this.camera.getState()),this.mouseLayer.style.touchAction=a.gestureTarget==="graph"?"none":a.gestureTarget==="shared"?"pan-x pan-y":"auto",a.gestureTarget!=="shared"&&this.gestureHint&&(this.gestureHint.kill(),this.gestureHint=null),this.mouseCaptor.setSettings(this.internals.settings),this.touchCaptor.setSettings(this.internals.settings),this}},{key:"cleanCameraState",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=a.tolerance,s=i===void 0?0:i,o=a.boundaries,l=Y({},e),u=o||this.nodeExtent,d=De(u.x,2),c=d[0],h=d[1],f=De(u.y,2),p=f[0],_=f[1],m=[this.graphToViewport({x:c,y:p},{cameraState:e}),this.graphToViewport({x:h,y:p},{cameraState:e}),this.graphToViewport({x:c,y:_},{cameraState:e}),this.graphToViewport({x:h,y:_},{cameraState:e})],g=1/0,b=-1/0,y=1/0,v=-1/0;m.forEach(function(N){var z=N.x,P=N.y;g=Math.min(g,z),b=Math.max(b,z),y=Math.min(y,P),v=Math.max(v,P)});var x=b-g,T=v-y,A=this.getDimensions(),w=A.width,R=A.height,D=0,G=0;if(x>=w?b<w-s?D=b-(w-s):g>s&&(D=g-s):b>w+s?D=b-(w+s):g<-s&&(D=g+s),T>=R?v<R-s?G=v-(R-s):y>s&&(G=y-s):v>R+s?G=v-(R+s):y<-s&&(G=y+s),D||G){var k=this.viewportToFramedGraph({x:0,y:0},{cameraState:e}),S=this.viewportToFramedGraph({x:D,y:G},{cameraState:e});D=S.x-k.x,G=S.y-k.y,l.x+=D,l.y+=G}return l}},{key:"refreshMatrices",value:function(){var e=this.camera.getState(),a=this.getDimensions(),i=this.getGraphDimensions(),s=this.getStagePadding();this.matrix=Tt(e,a,i,s),this.invMatrix=Tt(e,a,i,s,!0),this.correctionRatio=uu(this.matrix,e,a),this.graphToViewportRatio=this.getGraphToViewportRatio()}},{key:"processData",value:function(){var e;this.emit("beforeProcess"),(e=this.internals.attachmentManager)===null||e===void 0||e.clear();var a=Y({},this.pickingState.idsByKind),i=this.processNodes();(this.pendingProcess==="full"||i)&&this.processEdges(),wh(this.pickingState,this.internals),Ah(a,this.pickingState.idsByKind)||this.internals.hoverResolver.invalidate(),this.pendingProcess="none",this.emit("afterProcess")}},{key:"render",value:function(){var e=this;if(this.contextLost)return this;this.emit("beforeRender");var a=function(){return e.internals.hoverResolver.frameRendered(),e.emit("afterRender"),e};if(this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null),this.resize(),(this.pendingProcess!=="none"||this.needToRefreshState)&&(this.labelRenderer.labelsDirty=!0),this.pendingProcess!=="none"&&this.processData(),this.needToRefreshState&&this.refreshState(),this.needToRefreshState=!1,this.stateManager.clearDirtyTracking(),this.pendingProcess!=="none"&&this.processData(),this.clear(),this.resetWebGLTexture(),!this.internals.graph.order)return a();var i=this.mouseCaptor,s=this.camera.isAnimating()||i.isMoving||i.draggedEvents||i.currentWheelDirection;if(this.refreshMatrices(),this.frameId++,this.internals.settings.renderEdgeLabels&&!this.internals.edgeLabelProgram){var o=this.createEdgeLabelPrograms(),l=o.labelProgram,u=o.labelBackgroundProgram;this.internals.edgeLabelProgram=l,this.internals.edgeLabelBackgroundProgram=u}var d=this.internals.settings.DEBUG_logRenderStats?this.getDebugPrograms():null;d&&d.forEach(function(W){return W.resetDebugStats()}),this.internals.settings.DEBUG_gpuTimerQueries&&this.beginGpuTimerQuery(),this.internals.nodeFrameTexture.ensureCapacity(this.internals.nodeDataTexture.getCapacity()),this.internals.edgeFrameTexture.ensureCapacity(this.internals.edgeDataTexture.getCapacity());var c=this.getRenderParams(),h=je.edge.writesPickingThisFrame(this.internals)?c:Y(Y({},c),{},{pickingFrameBuffer:null});this.labelRenderer.resetFrame();var f=this.webGLContext,p=Math.ceil(this.width*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio),_=Math.ceil(this.height*this.internals.pixelRatio/this.internals.settings.pickingDownSizingRatio);if(f.bindFramebuffer(f.FRAMEBUFFER,this.pickingFrameBuffer),f.viewport(0,0,p,_),f.clear(f.COLOR_BUFFER_BIT|f.DEPTH_BUFFER_BIT),f.bindFramebuffer(f.FRAMEBUFFER,null),f.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),f.clear(f.COLOR_BUFFER_BIT|f.DEPTH_BUFFER_BIT),this.internals.nodeDataTexture.upload(),this.internals.edgeDataTexture.upload(),this.nodeProgram.uploadLayerTexture(),this.edgeProgram.uploadAttributeTexture(),this.emit("afterTexturesUpload"),this.internals.nodeDataTexture.bind(Ni),this.internals.edgeDataTexture.bind(Gi),this.edgeFramePass.run(c,this.internals.edgeFrameTexture,this.internals.edgeDataTexture.getHighWaterMark(),this.edgeProgram.getAttributeTexture(),this.nodeProgram.getAttributeTexture()),this.internals.edgeFrameTexture.bind(Ii),this.internals.settings.renderLabels){this.labelRenderer.computeDisplayedNodeLabels();var m=this.labelRenderer.buildFramePassPoints(),g=m.data,b=m.count;this.nodeFramePass.run(g,b,this.internals.nodeFrameTexture,c,this.nodeProgram.getAttributeTexture()),this.internals.nodeFrameTexture.bind(Fi)}this.internals.settings.renderEdgeLabels&&this.labelRenderer.computeDisplayedEdgeLabels();var y=$(this.customLayerPrograms.values()),v;try{for(y.s();!(v=y.n()).done;){var x=v.value.program;x.preRender&&x.preRender(c)}}catch(W){y.e(W)}finally{y.f()}f.bindFramebuffer(f.FRAMEBUFFER,null),f.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio),f.blendFunc(f.ONE,f.ONE_MINUS_SRC_ALPHA);var T=!this.internals.settings.hideLabelsOnMove||!s,A=$(this.depthLayers),w;try{for(A.s();!(w=A.n()).done;){var R=w.value,D=$(this.customLayerPrograms.values()),G;try{for(D.s();!(G=D.n()).done;){var k=G.value;k.depth===R&&k.program.render(c)}}catch(W){D.e(W)}finally{D.f()}var S=this.depthRanges.edges[R];if(S&&(!this.internals.settings.hideEdgesOnMove||!s)){var N=$(S),z;try{for(N.s();!(z=N.n()).done;){var P=z.value,E=P.offset,L=P.count;L>0&&this.edgeProgram.render(h,E,L)}}catch(W){N.e(W)}finally{N.f()}}this.internals.settings.renderEdgeLabels&&T&&(this.labelRenderer.renderEdgeLabelBackgrounds(je.edgeLabel.writesPickingThisFrame(this.internals)?c:Y(Y({},c),{},{pickingFrameBuffer:null}),R),this.labelRenderer.renderEdgeLabels(c,R)),this.labelRenderer.cacheAttachments(R),this.labelRenderer.renderBackdrops(Y(Y({},c),{},{pickingFrameBuffer:null}),R);var F=this.depthRanges.nodes[R];if(F){var M=$(F),V;try{for(M.s();!(V=M.n()).done;){var H=V.value,U=H.offset,q=H.count;q>0&&this.nodeProgram.render(c,U,q)}}catch(W){M.e(W)}finally{M.f()}}T&&(this.labelRenderer.renderAttachments(Y(Y({},c),{},{pickingFrameBuffer:null}),R),this.labelRenderer.renderLabelBackgrounds(je.nodeLabel.writesPickingThisFrame(this.internals)?c:Y(Y({},c),{},{pickingFrameBuffer:null}),R),this.internals.settings.renderLabels&&this.labelRenderer.renderWebGLLabels(c,R))}}catch(W){A.e(W)}finally{A.f()}return this.labelRenderer.labelsDirty=!1,this.internals.settings.DEBUG_displayPickingLayer&&(f.bindFramebuffer(f.READ_FRAMEBUFFER,this.pickingFrameBuffer),f.bindFramebuffer(f.DRAW_FRAMEBUFFER,null),f.blitFramebuffer(0,0,p,_,0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio,f.COLOR_BUFFER_BIT,f.NEAREST)),this.internals.settings.DEBUG_gpuTimerQueries&&this.endGpuTimerQuery(),this.pollGpuTimerQueries(),d&&this.logRenderStats(d),a()}},{key:"getDebugPrograms",value:function(){return[this.nodeProgram,this.edgeProgram,this.internals.labelProgram,this.internals.edgeLabelProgram,this.internals.edgeLabelBackgroundProgram,this.internals.backdropProgram,this.internals.labelBackgroundProgram,this.internals.attachmentProgram].filter(function(e){return e!==null})}},{key:"logRenderStats",value:function(e){var a={},i=$(e),s;try{for(i.s();!(s=i.n()).done;){var o=s.value;a[o.constructor.name]=Y({},o.debugStats)}}catch(l){i.e(l)}finally{i.f()}console.log("[sigma] DEBUG_logRenderStats: frame #".concat(this.frameId)),console.table(a)}},{key:"getGpuTimerExtension",value:function(){return this.gpuTimerExt===void 0&&(this.gpuTimerExt=this.webGLContext.getExtension("EXT_disjoint_timer_query_webgl2"),this.gpuTimerExt||console.warn("Sigma: DEBUG_gpuTimerQueries is enabled, but this browser/driver doesn't support EXT_disjoint_timer_query_webgl2.")),this.gpuTimerExt}},{key:"beginGpuTimerQuery",value:function(){var e=this.getGpuTimerExtension();if(e){var a=this.webGLContext,i=a.createQuery();i&&(a.beginQuery(e.TIME_ELAPSED_EXT,i),this.activeGpuTimerQuery=i)}}},{key:"endGpuTimerQuery",value:function(){!this.gpuTimerExt||!this.activeGpuTimerQuery||(this.webGLContext.endQuery(this.gpuTimerExt.TIME_ELAPSED_EXT),this.pendingGpuTimerQueries.push({query:this.activeGpuTimerQuery,frameId:this.frameId}),this.activeGpuTimerQuery=null)}},{key:"pollGpuTimerQueries",value:function(){if(this.pendingGpuTimerQueries.length!==0){var e=this.webGLContext,a=this.gpuTimerExt;if(!a){this.pendingGpuTimerQueries.forEach(function(c){var h=c.query;return e.deleteQuery(h)}),this.pendingGpuTimerQueries=[];return}var i=e.getParameter(a.GPU_DISJOINT_EXT),s=[],o=$(this.pendingGpuTimerQueries),l;try{for(o.s();!(l=o.n()).done;){var u=l.value;if(!e.getQueryParameter(u.query,e.QUERY_RESULT_AVAILABLE)){s.push(u);continue}if(!i){var d=e.getQueryParameter(u.query,e.QUERY_RESULT);console.log("[sigma] DEBUG_gpuTimerQueries: frame #".concat(u.frameId," GPU time = ").concat((d/1e6).toFixed(2),"ms"))}e.deleteQuery(u.query)}}catch(c){o.e(c)}finally{o.f()}this.pendingGpuTimerQueries=s}}},{key:"postEvaluateNode",value:function(e,a,i){var s=e;s.x===void 0&&(s.x=a.x),s.y===void 0&&(s.y=a.y),e.highlighted=i.isHighlighted;for(var o=0,l=this.nodeVariableEntries.length;o<l;o++){var u,d,c=De(this.nodeVariableEntries[o],2),h=c[0],f=c[1];s[h]=(u=(d=s[h])!==null&&d!==void 0?d:a[h])!==null&&u!==void 0?u:f.default}}},{key:"addNode",value:function(e){var a=this.internals.graph.getNodeAttributes(e),i=this.stateManager.getNodeState(e),s=this.internals.nodeDataCache[e]||{};if(Qa(this.stylesDeclaration.nodes,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateNode(s,a,i),this.nodeReducer){var o=this.nodeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=Y(Y({},s),o)}if(typeof s.x!="number"||typeof s.y!="number")throw new Error('Sigma: could not find a valid position (x, y) for node "'.concat(e,'". ')+"Provide coordinates via node attributes, styles, or a nodeReducer.");this.internals.nodeShapeMap?(!s.shape||!(s.shape in this.internals.nodeShapeMap))&&(s.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(s.shape=this.nodeShapeSlug),this.internals.nodeDataCache[e]=s,this.nodeGraphCoords[e]={x:s.x,y:s.y},kt(this.internals.nodesWithForcedLabels,e,St(s)),kt(this.internals.nodesWithBackdrop,e,ni(s)),this.itemBuckets.nodes.set(e,s.depth)}},{key:"updateNode",value:function(e){this.addNode(e);var a=this.internals.nodeDataCache[e];this.normalizationFunction.applyTo(a)}},{key:"removeNode",value:function(e){Ri(this.pickingState,"node",e),this.itemBuckets.nodes.remove(e),delete this.internals.nodeDataCache[e],delete this.nodeGraphCoords[e],delete this.nodeProgramIndex[e],this.internals.nodeDataTexture.free(e),this.internals.dragManager.removeNode(e),this.stateManager.removeNode(e),this.internals.nodesWithForcedLabels.delete(e),this.internals.nodesWithBackdrop.delete(e)}},{key:"postEvaluateEdge",value:function(e,a){for(var i=e,s=0,o=this.edgeVariableEntries.length;s<o;s++){var l,u,d=De(this.edgeVariableEntries[s],2),c=d[0],h=d[1];i[c]=(l=(u=i[c])!==null&&u!==void 0?u:a[c])!==null&&l!==void 0?l:h.default}}},{key:"applyEdgeSpread",value:function(e,a,i){var s;if(!(i.parallelCount<=1)){var o=this.internals.graph.source(e),l=this.internals.graph.target(e),u=o===l,d=u?a.selfLoopPath||a.path:a.parallelPath||a.path,c=d?this.edgePathsByName.get(d):void 0;if(c!=null&&c.spread){var h=(s=a.parallelSpread)!==null&&s!==void 0?s:.25,f=c.spread.compute(i.parallelIndex,i.parallelCount,h);!u&&this.internals.graph.isDirected(e)&&o>l&&(f=-f),a[c.spread.variable]=f}}}},{key:"addEdge",value:function(e){var a=this.internals.graph.getEdgeAttributes(e),i=this.stateManager.getEdgeState(e),s={};if(Ja(this.stylesDeclaration.edges,a,i,this.stateManager.graphState,this.internals.graph,s),this.postEvaluateEdge(s,a),this.edgeReducer){var o=this.edgeReducer(e,s,a,i,this.stateManager.graphState,this.internals.graph);s=Y(Y({},s),o)}this.applyEdgeSpread(e,s,i),this.internals.edgeDataCache[e]=s,kt(this.internals.edgesWithForcedLabels,e,St(s)),this.itemBuckets.edges.set(e,s.depth)}},{key:"updateEdge",value:function(e){this.addEdge(e)}},{key:"removeEdge",value:function(e){this.itemBuckets.edges.remove(e),delete this.internals.edgeDataCache[e],delete this.edgeProgramIndex[e],delete this.edgeTextureIndexCache[e],this.internals.edgeDataTexture.free(e),Ri(this.pickingState,"edge",e),this.stateManager.removeEdge(e),this.internals.edgesWithForcedLabels.delete(e)}},{key:"clearNodeIndices",value:function(){var e;this.labelRenderer.resetLabelGrid(),this.autoRescaleFrozen||(this.nodeExtent={x:[0,1],y:[0,1]}),this.internals.nodeDataCache={},this.nodeGraphCoords={},this.nodeProgramIndex={},(e=this.internals.nodeDataTexture)===null||e===void 0||e.clear(),this.internals.nodesWithForcedLabels.clear(),this.internals.nodesWithBackdrop.clear(),this.prevNodeVisibilities={},this.itemBuckets.nodes.clearAll(),this.depthRanges.nodes={},this.nodeBaseDepth={}}},{key:"clearEdgeIndices",value:function(){var e;this.internals.edgeDataCache={},this.edgeProgramIndex={},this.edgeTextureIndexCache={},(e=this.internals.edgeDataTexture)===null||e===void 0||e.clear(),this.internals.edgesWithForcedLabels.clear(),this.itemBuckets.edges.clearAll(),this.depthRanges.edges={},this.edgeBaseDepth={},this.edgeGroups.clear()}},{key:"clearIndices",value:function(){this.clearEdgeIndices(),this.clearNodeIndices()}},{key:"clearNodeState",value:function(){this.labelRenderer.resetFrame(),this.internals.nodesWithBackdrop.clear(),this.internals.dragManager.clear(),this.autoRescaleFrozen=!1,this.stateManager.clearNodes(),Dn(this.pickingState,"node")}},{key:"clearEdgeState",value:function(){this.labelRenderer.clearEdgeLabels(),this.stateManager.clearEdges(),Dn(this.pickingState,"edge")}},{key:"clearState",value:function(){this.clearEdgeState(),this.clearNodeState(),this.stateManager.resetGraphState()}},{key:"addNodeToProgram",value:function(e,a){var i,s=this.internals.nodeDataCache[e];this.internals.nodeDataTexture.allocate(e),(i=this.internals.nodeDataTexture).updateNode.apply(i,[e,s.x,s.y,s.size,this.getNodeShapeId(s)].concat(ce(mr(s)),[s.color]));var o=this.internals.nodeDataTexture.getIndex(e);this.nodeProgram.process(Et(this.pickingState,"node",e),a,s,o),this.nodeProgramIndex[e]=a}},{key:"addEdgeToProgram",value:function(e,a){var i,s,o=this.internals.edgeDataCache[e],l=this.internals.graph.source(e),u=this.internals.graph.target(e),d=this.internals.edgeDataTexture.allocate(e);this.edgeTextureIndexCache[e]=d;var c=l===u,h=!c&&((i=(s=this.stateManager.getEdgeState(e))===null||s===void 0?void 0:s.parallelCount)!==null&&i!==void 0?i:1)>1,f=this.edgeProgram.resolveEdgeIds(o,c,h),p=f.pathId,_=f.headId,m=f.tailId,g=f.headLengthRatio,b=f.tailLengthRatio;this.internals.edgeDataTexture.updateEdge(e,this.internals.nodeDataTexture.getIndex(l),this.internals.nodeDataTexture.getIndex(u),o.size,g,b,p,_,m),this.edgeProgram.process(Et(this.pickingState,"edge",e),a,this.internals.nodeDataCache[l],this.internals.nodeDataCache[u],o,d),this.edgeProgramIndex[e]=a}},{key:"getRenderParams",value:function(){return{frameId:this.frameId,matrix:this.matrix,invMatrix:this.invMatrix,width:this.width,height:this.height,pixelRatio:this.internals.pixelRatio,zoomRatio:this.camera.ratio,cameraAngle:this.camera.angle,sizeRatio:1/this.scaleSize(),correctionRatio:this.correctionRatio,downSizingRatio:this.internals.settings.pickingDownSizingRatio,minEdgeThickness:this.internals.settings.minEdgeThickness,antiAliasingFeather:this.internals.settings.antiAliasingFeather,nodePickingPadding:this.internals.settings.nodePickingPadding,edgePickingPadding:this.internals.settings.edgePickingPadding,labelPickingPadding:this.internals.settings.labelPickingPadding,nodeDataTextureUnit:Ni,nodeDataTextureWidth:this.internals.nodeDataTexture.getTextureWidth(),nodeFrameTextureUnit:Fi,nodeFrameTextureWidth:this.internals.nodeFrameTexture.getTextureWidth(),edgeDataTextureUnit:Gi,edgeDataTextureWidth:this.internals.edgeDataTexture.getTextureWidth(),edgeFrameTextureUnit:Ii,edgeFrameTextureWidth:this.internals.edgeFrameTexture.getTextureWidth(),pickingFrameBuffer:this.pickingFrameBuffer,labelPixelSnapping:this.internals.settings.labelPixelSnapping?1:0}}},{key:"getStagePadding",value:function(){var e=this.internals.settings,a=e.stagePadding,i=e.autoRescale;return i&&a||0}},{key:"getLayerElement",value:function(e){if(e==="mouse")return this.mouseLayer;var a=this.extraElements[e];if(!a)throw new Error('Sigma: layer "'.concat(e,'" does not exist'));return a}},{key:"initWebGLContext",value:function(){var e=this,a=this.createWebGLContext("stage");this.stageCanvas=this.extraElements.stage,this.webGLContext=a,this.stageCanvas.addEventListener("webglcontextlost",function(i){e.webGLContext&&(i.preventDefault(),e.contextLost=!0,e.renderFrame&&(cancelAnimationFrame(e.renderFrame),e.renderFrame=null),e.gpuTimerExt=void 0,e.activeGpuTimerQuery=null,e.pendingGpuTimerQueries=[],e.emit("webglContextLost"))}),this.stageCanvas.addEventListener("webglcontextrestored",function(){requestAnimationFrame(function(){e.webGLContext&&!e.webGLContext.isContextLost()&&e.restoreWebGLContext()})}),this.initPickingFramebuffer()}},{key:"initPickingFramebuffer",value:function(){var e=this.webGLContext,a=e.createFramebuffer();if(!a)throw new Error("Sigma: cannot create picking frame buffer");e.bindFramebuffer(e.FRAMEBUFFER,a);var i=e.createTexture();if(!i)throw new Error("Sigma: cannot create picking texture");e.bindTexture(e.TEXTURE_2D,i),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,null),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,i,0);var s=e.createRenderbuffer();if(!s)throw new Error("Sigma: cannot create picking depth buffer");if(e.bindRenderbuffer(e.RENDERBUFFER,s),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,1,1),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,s),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw new Error("Sigma: picking framebuffer is not complete");e.bindFramebuffer(e.FRAMEBUFFER,null),this.pickingFrameBuffer=a,this.pickingTexture=i,this.pickingDepthBuffer=s}},{key:"initPrograms",value:function(e,a){var i=this,s=this.webGLContext,o=Kc(s,this.pickingFrameBuffer,i,e?.nodes,a.antialiasNodes),l=o.nodeProgram,u=o.labelProgram,d=o.backdropProgram,c=o.labelBackgroundProgram,h=o.attachmentProgram,f=o.framePass,p=o.shapeSlug,_=o.shapeNameToIndex,m=o.shapeGlobalIds,g=o.variables;this.nodeProgram=l,this.nodeFramePass=f,this.nodeVariableEntries=Object.entries(g),p&&(this.nodeShapeSlug=p);var b=Zc(s,this.pickingFrameBuffer,i,e?.edges,a.antialiasEdges,e?.nodes),y=b.edgeProgram,v=b.createLabelPrograms,x=b.framePass,T=b.variables,A=b.paths;return this.createEdgeLabelPrograms=v,this.edgeProgram=y,this.edgeFramePass=x,this.edgeVariableEntries=Object.entries(T),this.edgePathsByName=new Map(A.map(function(w){return[w.name,w]})),{labelProgram:u,edgeLabelProgram:null,edgeLabelBackgroundProgram:null,backdropProgram:d,labelBackgroundProgram:c,attachmentProgram:h,nodeShapeMap:_??null,nodeGlobalShapeIds:m??null}}},{key:"restoreWebGLContext",value:function(){var e,a,i,s,o,l=this.internals;this.initPickingFramebuffer(),(e=l.nodeDataTexture)===null||e===void 0||e.restore(),(a=l.nodeFrameTexture)===null||a===void 0||a.restore(),(i=l.edgeDataTexture)===null||i===void 0||i.restore(),(s=l.edgeFrameTexture)===null||s===void 0||s.restore(),(o=l.attachmentManager)===null||o===void 0||o.restore(),l.hoverResolver.reset(),Object.assign(l,this.initPrograms(l.primitives,l.settings));var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value;c.program.kill(),c.program=c.factory(this.webGLContext)}}catch(h){u.e(h)}finally{u.f()}this.contextLost=!1,this.emit("webglContextRestored"),this.refresh()}},{key:"createLayer",value:function(e,a){var i=arguments.length>2&&arguments[2]!==void 0?arguments[2]:{};if(this.extraElements[e])throw new Error('Sigma: a layer named "'.concat(e,'" already exists'));var s=hn(a,{position:"absolute"},{class:"sigma-".concat(e)});return i.style&&Object.assign(s.style,i.style),this.extraElements[e]=s,"beforeLayer"in i&&i.beforeLayer?this.getLayerElement(i.beforeLayer).before(s):"afterLayer"in i&&i.afterLayer?this.getLayerElement(i.afterLayer).after(s):this.container.appendChild(s),s}},{key:"createCanvas",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.createLayer(e,"canvas",a)}},{key:"createWebGLContext",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=this.createCanvas(e,a);a.hidden&&i.remove();var s=i.getContext("webgl2",Y({preserveDrawingBuffer:!1,antialias:!1,depth:!0},a));if(!s)throw new Error("Sigma: WebGL 2 is not supported by your browser. Please use a modern browser (Chrome 56+, Firefox 51+, Safari 15+, Edge 79+).");return s.blendFunc(s.ONE,s.ONE_MINUS_SRC_ALPHA),s}},{key:"killLayer",value:function(e){if(e==="stage"||e==="mouse")throw new Error('Sigma: cannot kill built-in layer "'.concat(e,'"'));var a=this.extraElements[e];if(!a)throw new Error("Sigma: cannot kill layer ".concat(e,", which does not exist"));return a.remove(),delete this.extraElements[e],this}},{key:"getWebGLContext",value:function(){if(!this.webGLContext)throw new Error("Sigma: WebGL context is not available");return this.webGLContext}},{key:"getNodeDataTexture",value:function(){if(!this.internals.nodeDataTexture)throw new Error("Sigma: node data texture is not available");return this.internals.nodeDataTexture}},{key:"getNormalizationFunction",value:function(){return this.normalizationFunction}},{key:"addCustomLayerProgram",value:function(e,a,i){var s;if(!this.depthLayers.includes(a))throw new Error('Sigma: cannot add custom layer program at depth "'.concat(a,'", ')+"it must be declared in primitives.depthLayers. Current layers: ".concat(this.depthLayers.join(", ")));(s=this.customLayerPrograms.get(e))===null||s===void 0||s.program.kill();var o=i(this.webGLContext);return this.customLayerPrograms.set(e,{depth:a,factory:i,program:o}),o.cacheData&&o.cacheData(),this.scheduleRender(),this}},{key:"removeCustomLayerProgram",value:function(e){var a=this.customLayerPrograms.get(e);return a&&(a.program.kill(),this.customLayerPrograms.delete(e),this.scheduleRender()),this}},{key:"getCamera",value:function(){return this.camera}},{key:"setCamera",value:function(e){return this.camera.cancelAnimation(),this.unbindCameraHandlers(),this.camera=e,this.bindCameraHandlers(),this.scheduleRender(),this}},{key:"getContainer",value:function(){return this.container}},{key:"getGraph",value:function(){return this.internals.graph}},{key:"setGraph",value:function(e){return e===this.internals.graph?this:(this.stateManager.pruneNodes(function(a){return e.hasNode(a)}),this.stateManager.pruneEdges(function(a){return e.hasEdge(a)}),this.unbindGraphHandlers(),this.checkEdgesEventsFrame!==null&&(cancelAnimationFrame(this.checkEdgesEventsFrame),this.checkEdgesEventsFrame=null),this.internals.graph=e,this.autoRescaleFrozen=!1,this.bindGraphHandlers(),this.refresh(),this)}},{key:"getMouseCaptor",value:function(){return this.mouseCaptor}},{key:"getTouchCaptor",value:function(){return this.touchCaptor}},{key:"getDimensions",value:function(){return{width:this.width,height:this.height}}},{key:"getGraphDimensions",value:function(){var e=this.customBBox||this.nodeExtent;return{width:e.x[1]-e.x[0]||1,height:e.y[1]-e.y[0]||1}}},{key:"getNodeDisplayData",value:function(e){var a=this.internals.nodeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getEdgeDisplayData",value:function(e){var a=this.internals.edgeDataCache[e];return a?Object.assign({},a):void 0}},{key:"getNodeState",value:function(e){return this.stateManager.getNodeState(e)}},{key:"getEdgeState",value:function(e){return this.stateManager.getEdgeState(e)}},{key:"getGraphState",value:function(){return this.stateManager.getGraphState()}},{key:"setNodeState",value:function(e,a){return this.stateManager.setNodeState(e,a),this}},{key:"setEdgeState",value:function(e,a){return this.stateManager.setEdgeState(e,a),this}},{key:"setGraphState",value:function(e){return this.stateManager.setGraphState(e),this}},{key:"_setPanning",value:function(e){this.stateManager.setGraphState({isPanning:e})}},{key:"_setZooming",value:function(e){this.stateManager.setGraphState({isZooming:e})}},{key:"_hasNodeDrag",value:function(){var e=this.internals.dragManager;return!!(e.pendingNode||e.session)}},{key:"_showGestureHint",value:function(e){var a=this.internals.settings;a.gestureTarget==="shared"&&(this.gestureHint=this.gestureHint||new Uh(this.container),this.gestureHint.show(e,a))}},{key:"setNodesState",value:function(e,a){return this.stateManager.setNodesState(e,a),this}},{key:"setEdgesState",value:function(e,a){return this.stateManager.setEdgesState(e,a),this}},{key:"updateContainerCursor",value:function(){var e=this.stateManager.hovered,a=this.resolvedStageStyle.cursor||"";this.container.style.cursor=e&&Rh(this.internals,e)||a}},{key:"refreshStageStyle",value:function(){this.resolvedStageStyle=ei(this.stylesDeclaration.stage,this.stateManager.graphState),this.resolvedStageStyle.background!==void 0&&(this.container.style.backgroundColor=this.resolvedStageStyle.background),this.updateContainerCursor()}},{key:"getNodeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedNodeLabels)}},{key:"getEdgeDisplayedLabels",value:function(){return new Set(this.labelRenderer.displayedEdgeLabels)}},{key:"getSettings",value:function(){return Y({},this.internals.settings)}},{key:"getSetting",value:function(e){return this.internals.settings[e]}},{key:"getStyles",value:function(){return Y({},this.stylesDeclaration)}},{key:"getPrimitives",value:function(){return Y({},this.internals.primitives)}},{key:"setSetting",value:function(e,a){return this.internals.settings[e]=a,br(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"updateSetting",value:function(e,a){return this.setSetting(e,a(this.internals.settings[e])),this}},{key:"setSettings",value:function(e){return this.internals.settings=Y(Y({},this.internals.settings),e),br(this.internals.settings),this.handleSettingsUpdate(),this.scheduleRefresh(),this}},{key:"resize",value:function(e){var a=this.width,i=this.height;if(this.width=this.container.offsetWidth,this.height=this.container.offsetHeight,this.internals.pixelRatio=Ir(),this.width===0)if(this.internals.settings.allowInvalidContainer)this.width=1;else throw new Error("Sigma: Container has no width. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(this.height===0)if(this.internals.settings.allowInvalidContainer)this.height=1;else throw new Error("Sigma: Container has no height. You can set the allowInvalidContainer setting to true to stop seeing this error.");if(!e&&a===this.width&&i===this.height)return this;this.labelRenderer.labelsDirty=!0;for(var s=0,o=[this.mouseLayer].concat(ce(Object.values(this.extraElements)));s<o.length;s++){var l=o[s];l.style.width=this.width+"px",l.style.height=this.height+"px"}return this.webGLContext&&(this.stageCanvas.setAttribute("width",this.width*this.internals.pixelRatio+"px"),this.stageCanvas.setAttribute("height",this.height*this.internals.pixelRatio+"px"),this.webGLContext.viewport(0,0,this.width*this.internals.pixelRatio,this.height*this.internals.pixelRatio)),this.emit("resize"),this}},{key:"clear",value:function(){return this.emit("beforeClear"),this.webGLContext.bindFramebuffer(WebGLRenderingContext.FRAMEBUFFER,null),this.webGLContext.clear(WebGLRenderingContext.COLOR_BUFFER_BIT),this.emit("afterClear"),this}},{key:"scheduleStateRefresh",value:function(){this.needToRefreshState=!0,this.scheduleRender()}},{key:"refreshState",value:function(){var e=this,a;this.stateManager.flushGraphStateFlags();var i=this.stateManager.graphStateChanged&&this.internals.nodeStyleAnalysis.dependency==="graph-state",s=this.stateManager.graphStateChanged&&this.edgeStyleAnalysis.dependency==="graph-state",o=!1;if(i)this.internals.graph.forEachNode(function(p){e.refreshNodeState(p)&&(o=!0)});else if(this.internals.nodeStyleAnalysis.dependency!=="static"){var l=$(this.stateManager.dirtyNodes),u;try{for(l.s();!(u=l.n()).done;){var d=u.value;this.refreshNodeState(d)&&(o=!0)}}catch(p){l.e(p)}finally{l.f()}}if(s)this.internals.graph.forEachEdge(function(p){e.refreshEdgeState(p)&&(o=!0)});else if(this.edgeStyleAnalysis.dependency!=="static"){var c=$(this.stateManager.dirtyEdges),h;try{for(c.s();!(h=c.n()).done;){var f=h.value;this.refreshEdgeState(f)&&(o=!0)}}catch(p){c.e(p)}finally{c.f()}}this.stateManager.graphStateChanged&&(a=this.stylesDeclaration)!==null&&a!==void 0&&a.stage&&this.refreshStageStyle(),this.stateManager.clearDirtyTracking(),o&&(this.pendingProcess="full")}},{key:"refreshNodeState",value:function(e){var a=this.internals.nodeDataCache[e];if(!a||this.nodeReducer){var i,s,o,l,u=(i=this.internals.nodeDataCache[e])===null||i===void 0?void 0:i.depth,d=(s=this.internals.nodeDataCache[e])===null||s===void 0?void 0:s.zIndex,c=(o=this.internals.nodeDataCache[e])===null||o===void 0?void 0:o.labelAttachment;this.updateNode(e);var h=this.internals.nodeDataCache[e];this.internals.attachmentManager&&h.labelAttachment!==c&&this.internals.attachmentManager.invalidateNode(e);var f;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&h.shape&&h.shape in this.internals.nodeShapeMap?f=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[h.shape]]:f=In(h.shape||"circle"),(l=this.internals.nodeDataTexture).updateNode.apply(l,[e,h.x,h.y,h.size,f].concat(ce(mr(h)),[h.color])),u&&h.depth!==u&&this.updateNodeDepthRanges(e,u,h.depth);var p=this.nodeProgramIndex[e];return p!==void 0&&(this.addNodeToProgram(e,p),this.nodeProgram.invalidateBuffers()),d!==void 0&&h.zIndex!==d}var _=this.internals.graph.getNodeAttributes(e),m=this.stateManager.getNodeState(e),g=a.size,b=a.shape,y=a.depth,v=a.zIndex,x=a.labelAttachment,T=a.rotationAlignment,A=a.labelRotationAlignment,w=a.color;Qa(this.stylesDeclaration.nodes,_,m,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateNode(a,_,m);var R=this.nodeGraphCoords[e],D=a.x!==R.x||a.y!==R.y;if(D&&(R.x=a.x,R.y=a.y),this.normalizationFunction.applyTo(a),this.internals.nodeShapeMap?(!a.shape||!(a.shape in this.internals.nodeShapeMap))&&(a.shape=Object.keys(this.internals.nodeShapeMap)[0]):this.nodeShapeSlug&&(a.shape=this.nodeShapeSlug),this.internals.attachmentManager&&a.labelAttachment!==x&&this.internals.attachmentManager.invalidateNode(e),kt(this.internals.nodesWithForcedLabels,e,St(a)),kt(this.internals.nodesWithBackdrop,e,ni(a)),D||a.size!==g||a.shape!==b||a.rotationAlignment!==T||a.labelRotationAlignment!==A||a.color!==w){var G,k;this.internals.nodeShapeMap&&this.internals.nodeGlobalShapeIds&&a.shape&&a.shape in this.internals.nodeShapeMap?k=this.internals.nodeGlobalShapeIds[this.internals.nodeShapeMap[a.shape]]:k=In(a.shape||"circle"),(G=this.internals.nodeDataTexture).updateNode.apply(G,[e,a.x,a.y,a.size,k].concat(ce(mr(a)),[a.color]))}this.itemBuckets.nodes.set(e,a.depth),a.depth!==y&&this.updateNodeDepthRanges(e,y,a.depth);var S=this.nodeProgramIndex[e];return S!==void 0&&(this.addNodeToProgram(e,S),this.nodeProgram.invalidateBuffers()),a.zIndex!==v}},{key:"refreshEdgeState",value:function(e){var a=this.internals.edgeDataCache[e];if(!a||this.edgeReducer){var i=a?.depth,s=a?.zIndex;this.updateEdge(e);var o=this.internals.edgeDataCache[e];i&&o.depth!==i&&this.updateEdgeDepthRanges(e,i,o.depth);var l=this.edgeProgramIndex[e];return l!==void 0&&(this.addEdgeToProgram(e,l),this.edgeProgram.invalidateBuffers()),s!==void 0&&o.zIndex!==s}var u=this.internals.graph.getEdgeAttributes(e),d=this.stateManager.getEdgeState(e),c=a.depth,h=a.zIndex,f=a.size,p=a.path,_=a.selfLoopPath,m=a.parallelPath,g=a.head,b=a.tail;Ja(this.stylesDeclaration.edges,u,d,this.stateManager.graphState,this.internals.graph,a),this.postEvaluateEdge(a,u),this.applyEdgeSpread(e,a,d),kt(this.internals.edgesWithForcedLabels,e,St(a)),this.itemBuckets.edges.set(e,a.depth),a.depth!==c&&this.updateEdgeDepthRanges(e,c,a.depth);var y=this.edgeProgramIndex[e];if(y!==void 0){var v=a.size!==f||a.path!==p||a.selfLoopPath!==_||a.parallelPath!==m||a.head!==g||a.tail!==b;if(v)this.addEdgeToProgram(e,y),this.edgeProgram.invalidateBuffers();else{var x=this.internals.graph.source(e),T=this.internals.graph.target(e),A=this.internals.nodeDataCache[x],w=this.internals.nodeDataCache[T],R=this.edgeTextureIndexCache[e];this.edgeProgram.process(Et(this.pickingState,"edge",e),y,A,w,a,R),this.edgeProgram.invalidateBuffers()}}return a.zIndex!==h}},{key:"refresh",value:function(e){var a=this,i=e?.skipIndexation!==void 0?e?.skipIndexation:!1,s=e?.schedule!==void 0?e.schedule:!1,o=!e||!e.partialGraph;if(o)this.clearEdgeIndices(),this.clearNodeIndices(),this.internals.graph.forEachNode(function(A){return a.addNode(A)}),this.edgeGroups.rebuild(),this.internals.graph.forEachEdge(function(A){return a.addEdge(A)}),this.pendingProcess="full";else{for(var l,u,d=((l=e.partialGraph)===null||l===void 0?void 0:l.nodes)||[],c=0,h=d?.length||0;c<h;c++){var f,p,_=""+d[c],m=(f=this.internals.nodeDataCache[_])===null||f===void 0?void 0:f.labelAttachment;if(this.updateNode(_),this.internals.attachmentManager&&((p=this.internals.nodeDataCache[_])!==null&&p!==void 0&&p.labelAttachment||m)&&this.internals.attachmentManager.invalidateNode(_),i){var g=this.nodeProgramIndex[_];if(g===void 0)throw new Error('Sigma: node "'.concat(_,`" can't be repaint`));this.addNodeToProgram(_,g)}}i&&d.length>0&&(this.nodeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0);for(var b=(e==null||(u=e.partialGraph)===null||u===void 0?void 0:u.edges)||[],y=0,v=b.length;y<v;y++){var x=""+b[y];if(this.updateEdge(x),i){var T=this.edgeProgramIndex[x];if(T===void 0)throw new Error('Sigma: edge "'.concat(x,`" can't be repaint`));this.addEdgeToProgram(x,T)}}i&&b.length>0&&(this.edgeProgram.invalidateBuffers(),this.labelRenderer.labelsDirty=!0),!i&&this.pendingProcess!=="full"&&(this.pendingProcess=b.length>0?"full":"nodes")}return s?this.scheduleRender():this.render(),this}},{key:"scheduleRender",value:function(){var e=this;return this.renderFrame||(this.renderFrame=requestAnimationFrame(function(){e.render()})),this}},{key:"scheduleRefresh",value:function(e){return this.refresh(Y(Y({},e),{},{schedule:!0}))}},{key:"getViewportZoomedState",value:function(e,a){var i=this.camera.getState(),s=i.ratio,o=i.angle,l=i.x,u=i.y,d=this.internals.settings,c=d.minCameraRatio,h=d.maxCameraRatio;typeof h=="number"&&(a=Math.min(a,h)),typeof c=="number"&&(a=Math.max(a,c));var f=a/s,p={x:this.width/2,y:this.height/2},_=this.viewportToFramedGraph(e),m=this.viewportToFramedGraph(p);return{angle:o,x:(_.x-m.x)*(1-f)+l,y:(_.y-m.y)*(1-f)+u,ratio:a}}},{key:"viewRectangle",value:function(){var e=this.viewportToFramedGraph({x:0,y:0}),a=this.viewportToFramedGraph({x:this.width,y:0}),i=this.viewportToFramedGraph({x:0,y:this.height});return{x1:e.x,y1:e.y,x2:a.x,y2:a.y,height:a.y-i.y}}},{key:"framedGraphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?Tt(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding()):this.matrix),o=cn(s,e);return{x:(1+o.x)*this.width/2,y:(1-o.y)*this.height/2}}},{key:"viewportToFramedGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=!!a.cameraState||!!a.viewportDimensions||!!a.graphDimensions||!!a.padding,s=a.matrix||(i?Tt(a.cameraState||this.camera.getState(),a.viewportDimensions||this.getDimensions(),a.graphDimensions||this.getGraphDimensions(),a.padding||this.getStagePadding(),!0):this.invMatrix),o=cn(s,{x:e.x/this.width*2-1,y:1-e.y/this.height*2});return isNaN(o.x)&&(o.x=0),isNaN(o.y)&&(o.y=0),o}},{key:"viewportToGraph",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.normalizationFunction.inverse(this.viewportToFramedGraph(e,a))}},{key:"graphToViewport",value:function(e){var a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{};return this.framedGraphToViewport(this.normalizationFunction(e),a)}},{key:"graphToFramedGraph",value:function(e){return this.normalizationFunction(e)}},{key:"framedGraphToGraph",value:function(e){return this.normalizationFunction.inverse(e)}},{key:"getGraphToViewportRatio",value:function(){var e={x:0,y:0},a={x:1,y:1},i=Math.sqrt(Math.pow(e.x-a.x,2)+Math.pow(e.y-a.y,2)),s=this.graphToViewport(e),o=this.graphToViewport(a),l=Math.sqrt(Math.pow(s.x-o.x,2)+Math.pow(s.y-o.y,2));return l/i}},{key:"computeNodeExtent",value:function(){var e=this.nodeGraphCoords,a=Object.keys(e);if(!a.length)return{x:[0,1],y:[0,1]};for(var i=1/0,s=-1/0,o=1/0,l=-1/0,u=0,d=a.length;u<d;u++){var c=e[a[u]],h=c.x,f=c.y;h<i&&(i=h),h>s&&(s=h),f<o&&(o=f),f>l&&(l=f)}return{x:[i,s],y:[o,l]}}},{key:"getBBox",value:function(){return this.nodeExtent}},{key:"getCustomBBox",value:function(){return this.customBBox}},{key:"setCustomBBox",value:function(e){return this.customBBox=e,this.scheduleRender(),this}},{key:"kill",value:function(){var e,a,i,s,o;this.emit("kill"),this.removeAllListeners(),this.camera.cancelAnimation(),this.unbindCameraHandlers(),window.removeEventListener("resize",this.activeListeners.handleResize),this.mouseCaptor.kill(),this.touchCaptor.kill(),this.internals.hoverResolver.kill(),this.unbindGraphHandlers(),this.clearIndices(),this.clearState(),this.internals.nodeDataCache={},this.internals.edgeDataCache={},this.renderFrame&&(cancelAnimationFrame(this.renderFrame),this.renderFrame=null);for(var l=this.container;l.firstChild;)l.removeChild(l.firstChild);this.nodeProgram.kill(),this.nodeFramePass.kill(),this.edgeProgram.kill(),this.edgeFramePass.kill(),this.internals.labelProgram.kill(),(e=this.internals.edgeLabelProgram)===null||e===void 0||e.kill(),(a=this.internals.edgeLabelBackgroundProgram)===null||a===void 0||a.kill(),this.internals.backdropProgram.kill(),this.internals.labelBackgroundProgram.kill(),(i=this.internals.attachmentProgram)===null||i===void 0||i.kill(),(s=this.internals.attachmentManager)===null||s===void 0||s.kill(),this.internals.attachmentProgram=null,this.internals.attachmentManager=null;var u=$(this.customLayerPrograms.values()),d;try{for(u.s();!(d=u.n()).done;){var c=d.value.program;c.kill()}}catch(p){u.e(p)}finally{u.f()}if(this.customLayerPrograms.clear(),this.sdfAtlas&&(this.sdfAtlas=null),this.internals.nodeDataTexture&&(this.internals.nodeDataTexture.kill(),this.internals.nodeDataTexture=null),this.internals.nodeFrameTexture&&(this.internals.nodeFrameTexture.kill(),this.internals.nodeFrameTexture=null),this.internals.edgeDataTexture&&(this.internals.edgeDataTexture.kill(),this.internals.edgeDataTexture=null),this.internals.edgeFrameTexture&&(this.internals.edgeFrameTexture.kill(),this.internals.edgeFrameTexture=null),this.webGLContext){var h;(h=this.webGLContext.getExtension("WEBGL_lose_context"))===null||h===void 0||h.loseContext(),this.webGLContext=null}(o=this.gestureHint)===null||o===void 0||o.kill(),this.gestureHint=null,this.mouseLayer.remove();for(var f in this.extraElements)this.extraElements[f].remove();this.extraElements={}}},{key:"scaleSize",value:function(){var e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:1,a=arguments.length>1&&arguments[1]!==void 0?arguments[1]:this.camera.ratio;return e/this.internals.settings.zoomToSizeRatioFunction(a)*(this.getSetting("itemSizesReference")==="positions"?a*this.graphToViewportRatio:1)}},{key:"getStageCanvas",value:function(){return this.stageCanvas}},{key:"getMouseLayer",value:function(){return this.mouseLayer}}])})(ta),Zh=Kh;function zi(r,n){return typeof r=="number"?r:(Ee(r)==="object"&&r!==null&&"attribute"in r,n)}function Qh(r){var n={},t=n.cornerRadius,e=n.rotation,a=zi(t,0),i=zi(e,0),s=`
`.concat(Bo,`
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
`);return{name:"diamond",glsl:s,uniforms:[{name:"u_cornerRadius",type:"float",value:a},{name:"u_rotation",type:"float",value:i}],inradiusFactor:Math.SQRT1_2}}function Jh(r){var n={},t=n.segments,e=t===void 0?16:t,a=`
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
`;return{name:"curved",segments:e,glsl:a,uniforms:[],attributes:[{name:"curvature",size:1,type:WebGL2RenderingContext.FLOAT}],variables:{curvature:{type:"number",default:0}},spread:{variable:"curvature",compute:function(s,o,l){return(s-(o-1)/2)*l}}}}function ef(r){var n=r??{},t=n.lengthRatio,e=t===void 0?5:t,a=n.widthRatio,i=a===void 0?4:a,s=n.margin,o=s===void 0?0:s,l=`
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
`;return{name:"arrow",glsl:l,length:e,widthFactor:i,margin:o,uniforms:[],attributes:[]}}function Wr(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function tf(r){if(Array.isArray(r))return Wr(r)}function nf(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function rf(r,n){if(r){if(typeof r=="string")return Wr(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?Wr(r,n):void 0}}function af(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Nt(r){return tf(r)||nf(r)||rf(r)||af()}function Bn(r){"@babel/helpers - typeof";return Bn=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(n){return typeof n}:function(n){return n&&typeof Symbol=="function"&&n.constructor===Symbol&&n!==Symbol.prototype?"symbol":typeof n},Bn(r)}function Br(r){return Bn(r)==="object"&&r!==null&&"attribute"in r}function ss(r){return typeof r=="string"}function Gn(r){return Bn(r)==="object"&&r!==null&&"attribute"in r}function of(r){var n=r.filter(function(m){return m.fill}).length,t=Ie(n||1),e=r.flatMap(function(m,g){if(m.fill)return[];var b=m.size,y=m.mode,v=y==="pixels",x;return Gn(b)?x="v_borderSize_".concat(g+1):x=Ie(typeof b=="number"?b:0),v?["  float borderSize_".concat(g+1," = ").concat(x," * context.pixelToUV;")]:["  float borderSize_".concat(g+1," = context.shapeHalfSize * ").concat(x,";")]}).join(`
`),a=r.flatMap(function(m,g){return m.fill?[]:["borderSize_".concat(g+1)]}).join(" + "),i=a||"0.0",s=r.flatMap(function(m,g){return m.fill?["  float borderSize_".concat(g+1," = fillBorderSize;")]:[]}).join(`
`),o=r.map(function(m,g){return"  float boundary_".concat(g+1," = boundary_").concat(g," - borderSize_").concat(g+1,";")}).join(`
`),l=r.map(function(m,g){var b=m.color;return Br(b)?"  vec4 borderColor_".concat(g+1," = v_borderColor_").concat(g+1,";"):"  vec4 borderColor_".concat(g+1," = u_borderColor_").concat(g+1,";")}).join(`
`),u=r.map(function(m,g){return"  borderColor_".concat(g+1,`.a *= bias;
  if (borderSize_`).concat(g+1," <= 2.0 * context.aaWidth) { borderColor_").concat(g+1," = ").concat(g===0?"borderColor_1":"borderColor_".concat(g),"; }")}).join(`
`),d=r.map(function(m,g){return g===0?`if (context.sdf > boundary_1) {
    color = borderColor_1;
  } else `:"if (context.sdf > boundary_".concat(g,` - 2.0 * context.aaWidth) {
    color = mix(borderColor_`).concat(g+1,", borderColor_").concat(g,", (context.sdf - boundary_").concat(g,` + 2.0 * context.aaWidth) / (2.0 * context.aaWidth));
  } else if (context.sdf > boundary_`).concat(g+1,`) {
    color = borderColor_`).concat(g+1,`;
  } else `)}).join(""),c=[].concat(Nt(r.flatMap(function(m,g){var b=m.color;return Br(b)?["vec4 v_borderColor_".concat(g+1)]:[]})),Nt(r.flatMap(function(m,g){var b=m.size;return Gn(b)?["float v_borderSize_".concat(g+1)]:[]}))),h=r.flatMap(function(m,g){var b=m.color;return ss(b)?["vec4 u_borderColor_".concat(g+1)]:[]}),f=[].concat(Nt(c),Nt(h)).join(", "),p=Gn(r[0].size),_=`
vec4 layer_border(`.concat(f,`) {
  const float bias = 255.0 / 254.0;

  // Calculate border sizes (using context.shapeSize and context.pixelSize)
`).concat(e,`
`).concat(p?`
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
`);return _}function sf(r){var n,t=(n=r?.borders)!==null&&n!==void 0?n:[];if(t.length===0)return{name:"border",uniforms:[],attributes:[],glsl:"vec4 layer_border() { return vec4(0.0); }"};var e=WebGL2RenderingContext,a=e.UNSIGNED_BYTE,i=e.FLOAT,s=t.flatMap(function(l,u){var d=l.color;return ss(d)?[{name:"u_borderColor_".concat(u+1),type:"vec4",value:hu(d)}]:[]}),o=[].concat(Nt(t.flatMap(function(l,u){var d=l.color;return Br(d)?[{name:"borderColor_".concat(u+1),size:4,type:a,normalized:!0,source:d.attribute,defaultValue:d.default}]:[]})),Nt(t.flatMap(function(l,u){var d=l.size;return Gn(d)?[{name:"borderSize_".concat(u+1),size:1,type:i,source:d.attribute,defaultValue:d.default}]:[]})));return{name:"border",uniforms:s,attributes:o,glsl:of(t)}}function Or(r,n){(n==null||n>r.length)&&(n=r.length);for(var t=0,e=Array(n);t<n;t++)e[t]=r[t];return e}function lf(r){if(Array.isArray(r))return Or(r)}function uf(r){if(typeof Symbol<"u"&&r[Symbol.iterator]!=null||r["@@iterator"]!=null)return Array.from(r)}function ls(r,n){if(r){if(typeof r=="string")return Or(r,n);var t={}.toString.call(r).slice(8,-1);return t==="Object"&&r.constructor&&(t=r.constructor.name),t==="Map"||t==="Set"?Array.from(r):t==="Arguments"||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t)?Or(r,n):void 0}}function df(){throw new TypeError(`Invalid attempt to spread non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Mi(r){return lf(r)||uf(r)||ls(r)||df()}function us(r,n){if(!(r instanceof n))throw new TypeError("Cannot call a class as a function")}function cf(r,n){if(typeof r!="object"||!r)return r;var t=r[Symbol.toPrimitive];if(t!==void 0){var e=t.call(r,n);if(typeof e!="object")return e;throw new TypeError("@@toPrimitive must return a primitive value.")}return(n==="string"?String:Number)(r)}function ds(r){var n=cf(r,"string");return typeof n=="symbol"?n:n+""}function hf(r,n){for(var t=0;t<n.length;t++){var e=n[t];e.enumerable=e.enumerable||!1,e.configurable=!0,"value"in e&&(e.writable=!0),Object.defineProperty(r,ds(e.key),e)}}function cs(r,n,t){return n&&hf(r.prototype,n),Object.defineProperty(r,"prototype",{writable:!1}),r}function On(r){return On=Object.setPrototypeOf?Object.getPrototypeOf.bind():function(n){return n.__proto__||Object.getPrototypeOf(n)},On(r)}function hs(){try{var r=!Boolean.prototype.valueOf.call(Reflect.construct(Boolean,[],function(){}))}catch{}return(hs=function(){return!!r})()}function ff(r){if(r===void 0)throw new ReferenceError("this hasn't been initialised - super() hasn't been called");return r}function gf(r,n){if(n&&(typeof n=="object"||typeof n=="function"))return n;if(n!==void 0)throw new TypeError("Derived constructors may only return object or undefined");return ff(r)}function fs(r,n,t){return n=On(n),gf(r,hs()?Reflect.construct(n,t||[],On(r).constructor):n.apply(r,t))}function Ur(r,n){return Ur=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(t,e){return t.__proto__=e,t},Ur(r,n)}function gs(r,n){if(typeof n!="function"&&n!==null)throw new TypeError("Super expression must either be null or a function");r.prototype=Object.create(n&&n.prototype,{constructor:{value:r,writable:!0,configurable:!0}}),Object.defineProperty(r,"prototype",{writable:!1}),n&&Ur(r,n)}function vf(){var r=`#version 300 es
in vec2 a_position;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
  `;return r}var jr=[-1,1,1,1,-1,-1,1,-1],pf=new Float32Array(jr),mf=(function(r){function n(t,e,a){var i;us(this,n),i=fs(this,n,[t,e,a]),i.verticesCount=jr.length/2;var s=i.normalProgram.buffer;return t.bindBuffer(t.ARRAY_BUFFER,s),t.bufferData(t.ARRAY_BUFFER,pf,t.STATIC_DRAW),t.bindBuffer(t.ARRAY_BUFFER,null),i}return gs(n,r),cs(n,[{key:"getDefinition",value:function(){var e=this.getCustomLayerDefinition(),a=e.FRAGMENT_SHADER_SOURCE,i=e.CAMERA_UNIFORMS,s=e.DATA_UNIFORMS;return{UNIFORMS:[].concat(Mi(i),Mi(s)),FRAGMENT_SHADER_SOURCE:a,VERTEX_SHADER_SOURCE:vf(),VERTICES:4,METHOD:WebGL2RenderingContext.TRIANGLE_STRIP,ATTRIBUTES:[{name:"a_position",size:2,type:WebGL2RenderingContext.FLOAT}]}}},{key:"hasNothingToRender",value:function(){return!1}},{key:"setUniforms",value:function(e,a){this.setCameraUniforms(e,a)}},{key:"cacheData",value:function(){var e=this.normalProgram.gl;e.useProgram(this.normalProgram.program),this.cacheDataUniforms(this.normalProgram)}},{key:"render",value:function(e){this.bindProgram(this.normalProgram),this.renderProgram(e,this.normalProgram),this.unbindProgram(this.normalProgram)}},{key:"drawWebGL",value:function(e,a){var i=a.gl;i.drawArrays(e,0,jr.length/2)}},{key:"bindProgram",value:function(e){var a=this,i=e.gl,s=e.buffer;i.bindBuffer(i.ARRAY_BUFFER,s);var o=0;this.ATTRIBUTES.forEach(function(l){return o+=a.bindAttribute(l,e,o)})}}])})(mt),bf=0;function yf(r,n,t){var e=arguments.length>3&&arguments[3]!==void 0?arguments[3]:"webgl-layer-".concat(bf++);return n.addCustomLayerProgram(e,r,function(a){return new t(a,null,n)}),function(){return n.removeCustomLayerProgram(e)}}function xf(r,n,t){return(n=ds(n))in r?Object.defineProperty(r,n,{value:t,enumerable:!0,configurable:!0,writable:!0}):r[n]=t,r}function _f(r){if(Array.isArray(r))return r}function Tf(r,n){var t=r==null?null:typeof Symbol<"u"&&r[Symbol.iterator]||r["@@iterator"];if(t!=null){var e,a,i,s,o=[],l=!0,u=!1;try{if(i=(t=t.call(r)).next,n!==0)for(;!(l=(e=i.call(t)).done)&&(o.push(e.value),o.length!==n);l=!0);}catch(d){u=!0,a=d}finally{try{if(!l&&t.return!=null&&(s=t.return(),Object(s)!==s))return}finally{if(u)throw a}}return o}}function Sf(){throw new TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}function Wi(r,n){return _f(r)||Tf(r,n)||ls(r,n)||Sf()}function Bi(r,n){var t=Object.keys(r);if(Object.getOwnPropertySymbols){var e=Object.getOwnPropertySymbols(r);n&&(e=e.filter(function(a){return Object.getOwnPropertyDescriptor(r,a).enumerable})),t.push.apply(t,e)}return t}function Oi(r){for(var n=1;n<arguments.length;n++){var t=arguments[n]!=null?arguments[n]:{};n%2?Bi(Object(t),!0).forEach(function(e){xf(r,e,t[e])}):Object.getOwnPropertyDescriptors?Object.defineProperties(r,Object.getOwnPropertyDescriptors(t)):Bi(Object(t)).forEach(function(e){Object.defineProperty(r,e,Object.getOwnPropertyDescriptor(t,e))})}return r}function Ef(){return`#version 300 es
precision mediump float;

uniform vec4 u_color;

out vec4 fragColor;

void main() {
  // Premultiply alpha to match sigma's (ONE, ONE_MINUS_SRC_ALPHA) blend mode
  fragColor = vec4(u_color.rgb * u_color.a, u_color.a);
}
`}var wf={color:"rgba(255, 255, 255, 0.5)"};function Af(r){var n=Oi(Oi({},wf),r||{}),t=n.color,e=wt(t),a=Wi(e,4),i=a[0],s=a[1],o=a[2],l=a[3],u=(function(d){function c(){return us(this,c),fs(this,c,arguments)}return gs(c,d),cs(c,[{key:"getCustomLayerDefinition",value:function(){return{FRAGMENT_SHADER_SOURCE:Ef(),DATA_UNIFORMS:[],CAMERA_UNIFORMS:["u_color"]}}},{key:"cacheDataUniforms",value:function(f){}},{key:"setCameraUniforms",value:function(f,p){var _=p.gl,m=p.uniformLocations;_.uniform4f(m.u_color,i/255,s/255,o/255,l/255)}}])})(mf);return u.setColor=function(d){var c=wt(d),h=Wi(c,4);i=h[0],s=h[1],o=h[2],l=h[3]},u}const Ui={0:"#1e56a0",1:"#0f766e",2:"#d97706",3:"#7c3aed",4:"#0284c7",5:"#be185d"},ji={0:"#60a5fa",1:"#34d399",2:"#fbbf24",3:"#c4b5fd",4:"#38bdf8",5:"#fb7185"},zn={directed:"#3b82f6",undirected:"#8b5cf6"},Sr='Inter, "Noto Sans SC", "PingFang SC", system-ui, sans-serif',Rf=new Set(["prerequisite","causality","causal","depends_on","depends","supports","support","derives","extends","part_of","contains","precedes","leads_to","explains","example"]);function Df(r,n){return typeof n=="boolean"?n:r?Rf.has(r.toLowerCase()):!1}function Er(r){let n=2166136261;for(let t=0;t<r.length;t+=1)n^=r.charCodeAt(t),n=Math.imul(n,16777619);return(n>>>0)/4294967295}function Hi(r){return r.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}function Cf(r,n=18){const t=r.replace(/\s+/g," ").trim();return t.length<=n?t:`${t.slice(0,n-1)}…`}function wr(r,n){return r<=28?Number.POSITIVE_INFINITY:n>=1?Math.min(10,Math.max(4,Math.ceil(r*.04))):n>=.65?22:n>=.4?55:n>=.24?130:Number.POSITIVE_INFINITY}function kf(r){const n=r?.mastery;return n==="weak"||n==="forgotten"?"needs_review":n==="stable"||n==="strong"?"mastered":n==="new"||n==="learning"||n==="medium"?"learning":typeof r?.retrievability=="number"&&Number.isFinite(r.retrievability)?r.retrievability<.5?"needs_review":r.retrievability>=.8?"mastered":"learning":"unseen"}function $i(r,n,t){switch(r){case"needs_review":return{borderColor:n?"#fbbf24":"#d97706",borderSize:.19,dotColor:n?"#fbbf24":"#d97706"};case"mastered":return{borderColor:n?"#34d399":"#16794c",borderSize:.14,dotColor:n?"#34d399":"#16794c"};case"learning":return{borderColor:t,borderSize:.08,dotColor:n?"#60a5fa":"#1e56a0"};default:return{borderColor:n?"#333845":"#d6dbe5",borderSize:.11,dotColor:n?"#6b7280":"#8b92a1"}}}const Lf=ae.forwardRef(function({data:n,dark:t,domainFilter:e,edgeKindFilter:a="all",egoDepth:i=1,timelapseVisibleIds:s=null,timelapseHighlightId:o=null,query:l,selectedId:u,pathNodeIds:d,pathEdgeIds:c,onSelect:h,onCommunitiesChange:f,onConceptCommunityMapChange:p,onFallbackList:_},m){const g=ae.useRef(null),b=ae.useRef(null),y=ae.useRef(null),v=ae.useRef(null),[x,T]=ae.useState(null),[A,w]=ae.useState(null),R=ae.useRef(h);R.current=h;const D=ae.useRef(s);D.current=s;const G=t?ji:Ui,k=t?"#15171c":"#f5f4f0",S=t?"#1b1d23":"#ffffff",N=t?"#f2f0ea":"#17181c",z=ae.useRef(t);z.current=t;const P=ae.useRef(N);P.current=N;const E=ae.useMemo(()=>{const W=new Map;for(const ee of n.concepts)W.set(ee.id,ee);return W},[n.concepts]),{graph:L,rawCommunities:F,minScore:M,maxScore:V,graphSpan:H}=ae.useMemo(()=>{const W=new Ae({type:"directed",multi:!1}),ee=n.concepts,ne=n.links,le=n.domains,ge=new Set(ee.map(j=>j.domain_id).filter(j=>!!j)),oe=le.length>=2&&ge.size>=2,te=new Map,se=new Map;le.forEach((j,ie)=>{te.set(j.id,ie%6),se.set(j.id,j.name)});const ye=z.current,Q=ye?ji:Ui,K=ye?"#1b1d23":"#ffffff",B=Math.PI*(3-Math.sqrt(5));ee.forEach((j,ie)=>{const re=12+Math.sqrt(ie+1)*18,pe=ie*B+Er(j.id)*.45,Te=j.domain_id?se.get(j.domain_id):void 0,Re=kf(j.mastery),Ne=$i(Re,ye,K),Ce=!!(j.mastery?.mastery&&j.mastery.mastery!=="unseen")||typeof j.mastery?.retrievability=="number"&&Number.isFinite(j.mastery.retrievability)||!!(j.mastery?.review_count&&j.mastery.review_count>0),Ue=typeof j.mastery?.retrievability=="number"&&Number.isFinite(j.mastery.retrievability)?Math.round(Math.max(0,Math.min(1,j.mastery.retrievability))*100):null,nt=Ce?Ue!=null?`${Ft(j.mastery?.mastery)} ${Ue}%`:Ft(j.mastery?.mastery):"已收录",O=[Te,nt,`${j.mention_count??1} 次提及`].filter(Boolean);W.addNode(j.id,{x:Math.cos(pe)*re,y:Math.sin(pe)*re,score:1,rank:ie,label:Cf(j.canonical_label,18),fullLabel:j.canonical_label,metaText:O.join(" · "),modularityClass:0,communityId:j.domain_id||"unassigned",domainId:j.domain_id||"unassigned",degree:0,mentions:j.mention_count??1,masteryTier:Re,color:Q[0],surfaceColor:K,masteryDotColor:Ne.dotColor,borderColor:Ne.borderColor,borderSize:Ne.borderSize})});const fe=new Set;for(const j of ne){if(!W.hasNode(j.from_concept)||!W.hasNode(j.to_concept)||j.from_concept===j.to_concept)continue;const ie=`${j.from_concept}__${j.to_concept}`;if(fe.has(ie))continue;fe.add(ie);const re=Df(j.relation_type,j.directed==null?void 0:!!j.directed);W.addEdgeWithKey(j.id,j.from_concept,j.to_concept,{edgeKind:re?"directed":"undirected",relationType:j.relation_type||"related",label:qi(j.relation_type||"related"),linkId:j.id})}const ve=[];if(oe){const j=new Map;W.forEachNode((re,pe)=>{const Te=pe.domainId,Re=te.get(Te)??5;W.setNodeAttribute(re,"communityId",Te),W.setNodeAttribute(re,"modularityClass",Re),W.setNodeAttribute(re,"color",Q[Re%6]),j.set(Te,(j.get(Te)??0)+1)}),le.forEach((re,pe)=>{const Te=j.get(re.id)??0;Te>0&&ve.push({id:re.id,label:re.name,paletteIdx:pe%6,count:Te,source:"domain"})});const ie=j.get("unassigned")??0;ie>0&&ve.push({id:"unassigned",label:"未归类概念",paletteIdx:5,count:ie,source:"domain"})}else if(W.order>0){let j={};if(W.size>0)try{j=Ql(W,{resolution:1.05})}catch{j={}}const ie=new Map,re=new Map;W.forEachNode((Te,Re)=>{const Ne=j[Te]??0,Ce=`louvain-${Ne}`,Ue=Ne%6;W.setNodeAttribute(Te,"communityId",Ce),W.setNodeAttribute(Te,"modularityClass",Ue),W.setNodeAttribute(Te,"color",Q[Ue]),ie.set(Ce,(ie.get(Ce)??0)+1);const nt=W.degree(Te)*2+Re.mentions,O=re.get(Ce);(!O||nt>O.score)&&re.set(Ce,{label:Re.label,score:nt})}),[...ie.entries()].sort((Te,Re)=>Re[1]-Te[1]).forEach(([Te,Re],Ne)=>{const Ce=Number.parseInt(Te.replace("louvain-",""),10)||Ne,Ue=re.get(Te)?.label;ve.push({id:Te,label:Ue?`${Ue} 社区`:`社区 ${Ne+1}`,paletteIdx:Ce%6,count:Re,source:"louvain"})})}const me=new Map;ve.forEach((j,ie)=>me.set(j.id,ie));const J=Math.max(1,ve.length);W.forEachNode((j,ie)=>{const pe=(me.get(ie.communityId)??0)/J*Math.PI*2,Te=J>1?42:0,Re=Math.cos(pe)*Te,Ne=Math.sin(pe)*Te,Ce=12+Er(j+"r")*26,Ue=Er(j+"a")*Math.PI*2;W.setNodeAttribute(j,"x",Re+Math.cos(Ue)*Ce),W.setNodeAttribute(j,"y",Ne+Math.sin(Ue)*Ce)});let be=1/0,we=-1/0;if(W.forEachNode((j,ie)=>{const re=W.degree(j),pe=re*1.4+Math.log1p(Math.max(0,ie.mentions))*2;W.setNodeAttribute(j,"degree",re),W.setNodeAttribute(j,"score",pe),pe<be&&(be=pe),pe>we&&(we=pe)}),Number.isFinite(be)||(be=0),(!Number.isFinite(we)||we<=be)&&(we=be+1),W.nodes().sort((j,ie)=>{const re=W.getNodeAttributes(j),pe=W.getNodeAttributes(ie);return pe.score!==re.score?pe.score-re.score:pe.degree!==re.degree?pe.degree-re.degree:pe.mentions!==re.mentions?pe.mentions-re.mentions:j.localeCompare(ie)}).forEach((j,ie)=>{W.setNodeAttribute(j,"rank",ie)}),W.order>=2){const j=W.order<=40,ie=W.order>500?80:j?180:140;au.assign(W,{iterations:ie,settings:{gravity:j?1.8:1,scalingRatio:j?5.5:W.order>100?14:9.5,barnesHutOptimize:W.order>160,strongGravityMode:j,slowDown:1.4,adjustSizes:j,outboundAttractionDistribution:!0}})}let Pe=1/0,ke=-1/0,Fe=1/0,ue=-1/0;W.forEachNode((j,ie)=>{ie.x<Pe&&(Pe=ie.x),ie.x>ke&&(ke=ie.x),ie.y<Fe&&(Fe=ie.y),ie.y>ue&&(ue=ie.y)});const Se=Number.isFinite(Pe)&&Number.isFinite(ke)?Math.max(20,ke-Pe,ue-Fe):100;return{graph:W,rawCommunities:ve,minScore:be,maxScore:we,graphSpan:Se}},[n]),{communities:U,conceptCommunityMap:q}=ae.useMemo(()=>{const W=F.map(le=>({id:le.id,label:le.label,color:G[le.paletteIdx%6],count:le.count,source:le.source})),ee=new Map;for(const le of W)ee.set(le.id,le);const ne={};return L.forEachNode((le,ge)=>{const oe=ee.get(ge.communityId);oe&&(ne[le]={id:oe.id,label:oe.label,color:oe.color})}),{communities:W,conceptCommunityMap:ne}},[F,L,G]);return ae.useEffect(()=>{f?.(U)},[U,f]),ae.useEffect(()=>{p?.(q)},[q,p]),ae.useEffect(()=>{const W=g.current;if(!W)return;w(null);const ne=document.createElement("canvas").getContext("2d");function le({attributes:ue}){const Se=String(ue.metaText||"").trim();if(!Se)return null;const j=P.current,ie=typeof ue.masteryDotColor=="string"&&ue.masteryDotColor?ue.masteryDotColor:j,re=11;let pe=Se.length*10+22;return ne&&(ne.font=`${re}px ${Sr}`,pe=Math.ceil(ne.measureText(Se).width)+22),{type:"svg",svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${pe}" height="19">
            <circle cx="6" cy="9.5" r="3" fill="${Hi(ie)}" />
            <text x="14" y="13" font-family='${Sr}' font-size="${re}" fill="${j}" opacity="0.82">${Hi(Se)}</text>
          </svg>`}}const ge=L.order>80?.78:L.order>30?.94:1.15,oe=H*.0085*ge,te=H*.025*ge,se=H*.0022*ge,ye=H*.0046*ge,Q=()=>new Zh(L,W,{customNodeState:{status:"normal"},customEdgeState:{status:"normal"},customGraphState:{hasActiveSubgraph:!1,labelLimit:wr(L.order,1),isDark:z.current},primitives:{depthLayers:["edges","nodes","overlay","activeEdges","activeNodes","focusedNodes"],nodes:{shapes:[Qh()],variables:{borderColor:{type:"color",default:"#ffffff"},borderSize:{type:"number",default:.11},surfaceColor:{type:"color",default:"#ffffff"}},layers:[So(),sf({borders:[{size:{attribute:"borderSize",default:.11},color:{attribute:"borderColor",default:"#ffffff"},mode:"relative"},{size:.07,color:{attribute:"surfaceColor",default:"#ffffff"},mode:"relative"},{size:0,fill:!0,color:{attribute:"color"}}]})],labelAttachments:{conceptMeta:le}},edges:{paths:[Eo(),Jh(),wo()],extremities:[ef({lengthRatio:6,widthRatio:4})],layers:[Ht()]}},styles:{stage:{background:"transparent"},nodes:[Xa.nodes,{color:{attribute:"color"},labelFont:Sr,labelSize:12,labelColor:"#17181c",backdropColor:"#ffffff",backdropBorderColor:"#ded5c4",backdropBorderWidth:1,backdropCornerRadius:10,backdropShadowColor:"rgba(42, 32, 18, 0.12)",backdropLabelPadding:10,labelBackgroundColor:"#ffffffcc",labelBackgroundPadding:3,size:{attribute:"score",min:oe,max:te,minValue:M,maxValue:V}},{when:(ue,Se,{isDark:j})=>!!j,then:{labelColor:"#f2f0ea",backdropColor:"#1b1d23",backdropBorderColor:"#3b352c",backdropShadowColor:"rgba(0, 0, 0, 0.42)",labelBackgroundColor:"#1b1d23cc"}},{matchState:"status",cases:{normal:{depth:"nodes"},active:{depth:"activeNodes"}}},{when:(ue,{status:Se,isHovered:j,isHighlighted:ie},{hasActiveSubgraph:re,labelLimit:pe})=>!j&&!ie&&!(re&&Se==="active")&&typeof ue.rank=="number"&&ue.rank>=pe,then:{labelVisibility:"hidden"}},{when:(ue,{isHovered:Se,isHighlighted:j})=>Se||j,then:{depth:"focusedNodes",labelVisibility:"visible",labelAttachment:"conceptMeta",backdropVisibility:"visible"}},{when:(ue,{status:Se},{hasActiveSubgraph:j})=>j&&Se==="normal",then:{labelVisibility:"hidden"}}],edges:[Xa.edges,{depth:"edges",path:"straight",parallelPath:"curved",selfLoopPath:"loop",opacity:.3,size:se,color:{attribute:"edgeKind",dict:zn}},{when:(ue,Se,{isDark:j})=>!!j,then:{opacity:.36}},{matchData:"edgeKind",cases:{directed:{head:"arrow"}}},{matchState:"status",cases:{direct:{depth:"activeEdges",opacity:1,size:ye},indirect:{depth:"activeEdges",opacity:.5,size:ye*.85},path:{depth:"activeEdges",opacity:1,size:ye*1.35,color:"#1d4ed8"}}},{when:(ue,{status:Se},{isDark:j})=>Se==="path"&&!!j,then:{color:"#60a5fa"}}]},settings:{itemSizesReference:"positions",renderLabels:!0,renderEdgeLabels:L.size<=60,labelDensity:.16,labelGridCellSize:160,labelRenderedSizeThreshold:L.order>100?7:5,stagePadding:68,minCameraRatio:.05,maxCameraRatio:4.5,allowInvalidContainer:!0}});let K;try{K=Q()}catch(ue){w(ue instanceof Error?ue.message:"WebGL 星图渲染初始化失败");return}const B=z.current?"#15171c":"#f5f4f0",fe=Af({color:`${B}00`});yf("overlay",K,fe),y.current=K,v.current=fe;let ve=wr(L.order,K.getCamera().getState().ratio);const me=()=>{const ue=K.getCamera().getState().ratio,Se=wr(L.order,ue);Se!==ve&&(ve=Se,K.setGraphState({labelLimit:Se}))},J=()=>{const ue=b.current;if(!ue)return;const Se=K.getCamera().getState().ratio,j=D.current,ie=new Map;L.forEachNode((pe,Te)=>{if(j&&!j.has(pe))return;const Re=K.getNodeDisplayData(pe);if(!Re)return;const Ne=ie.get(Te.communityId)??[];Ne.push({x:Re.x,y:Re.y}),ie.set(Te.communityId,Ne)}),ue.querySelectorAll("[data-cluster-wm]").forEach(pe=>{const Te=pe.dataset.clusterWm||"",Re=ie.get(Te);if(!Re||Re.length<2||Se<.42){pe.style.opacity="0";return}let Ne=0,Ce=-1/0;for(const nt of Re)Ne+=nt.x,nt.y>Ce&&(Ce=nt.y);const Ue=K.graphToViewport({x:Ne/Re.length,y:Ce});pe.style.transform=`translate3d(${Math.round(Ue.x)}px, ${Math.round(Ue.y-26)}px, 0) translate(-50%, -100%)`,pe.style.opacity=Se<.6?"0.48":"0.84"})},be=({node:ue})=>{const Se=E.get(ue)??null;R.current(Se)},we=()=>{R.current(null)},Oe=({node:ue})=>{T(ue),W.style.cursor="pointer"},Pe=()=>{T(null),W.style.cursor="grab"},ke=ue=>{ue.preventDefault(),w("浏览器 WebGL 上下文已暂停")};K.on("clickNode",be),K.on("clickStage",we),K.on("enterNode",Oe),K.on("leaveNode",Pe),K.on("afterRender",J),K.getCamera().on("updated",me),me(),J();const Fe=W.querySelectorAll("canvas");return Fe.forEach(ue=>ue.addEventListener("webglcontextlost",ke)),()=>{Fe.forEach(ue=>ue.removeEventListener("webglcontextlost",ke)),K.kill(),y.current=null,v.current=null}},[L,M,V,H,E]),ae.useEffect(()=>{L.forEachNode((ee,ne)=>{const le=$i(ne.masteryTier,t,S),ge=G[ne.modularityClass%6];ne.color!==ge&&L.setNodeAttribute(ee,"color",ge),ne.surfaceColor!==S&&L.setNodeAttribute(ee,"surfaceColor",S),ne.borderColor!==le.borderColor&&L.setNodeAttribute(ee,"borderColor",le.borderColor),ne.borderSize!==le.borderSize&&L.setNodeAttribute(ee,"borderSize",le.borderSize),ne.masteryDotColor!==le.dotColor&&L.setNodeAttribute(ee,"masteryDotColor",le.dotColor)});const W=y.current;W&&(W.setGraphState({isDark:t}),W.refresh({skipIndexation:!0}))},[L,t,G,S]),ae.useEffect(()=>{const W=y.current,ee=v.current;if(!W||!ee)return;const ne=l.trim().toLowerCase(),le=d.length>0,ge=new Set(d),oe=new Set(c),te=x||u,se=e!=="all",ye=a!=="all",Q=!!ne,K=s!==null,B=!!(te||le||se||ye||Q||K);if(K&&s)L.forEachNode(fe=>{const ve=s.has(fe);W.setNodeState(fe,{status:ve?"active":"normal",isHighlighted:!!(o&&fe===o&&ve)})}),L.forEachEdge((fe,ve,me,J)=>{const we=(!ye||ve.edgeKind===a)&&s.has(me)&&s.has(J);W.setEdgeState(fe,{status:we?"direct":"normal"})});else if(le)L.forEachNode(fe=>{const ve=ge.has(fe);W.setNodeState(fe,{status:ve?"active":"normal",isHighlighted:ve})}),L.forEachEdge((fe,ve,me,J)=>{const be=oe.has(ve.linkId)||ge.has(me)&&ge.has(J);W.setEdgeState(fe,{status:be?"path":"normal"})});else if(te&&L.hasNode(te)){const fe=new Set(L.neighbors(te)),ve=new Set([te,...fe]);if(i===2)for(const me of fe)for(const J of L.neighbors(me))ve.add(J);L.forEachNode(me=>{const J=ve.has(me);W.setNodeState(me,{status:J?"active":"normal",isHighlighted:me===u})}),L.forEachEdge((me,J,be,we)=>{if(ye&&J.edgeKind!==a){W.setEdgeState(me,{status:"normal"});return}let Oe="normal";be===te||we===te?Oe="direct":ve.has(be)&&ve.has(we)&&(Oe="indirect"),W.setEdgeState(me,{status:Oe})})}else if(se||Q||ye){const fe=new Set,ve=new Set;ye&&L.forEachEdge((me,J,be,we)=>{J.edgeKind===a&&(ve.add(be),ve.add(we))}),L.forEachNode((me,J)=>{const be=!se||J.communityId===e||J.domainId===e,we=!Q||(J.fullLabel||J.label).toLowerCase().includes(ne),Oe=!ye||ve.has(me),Pe=be&&we&&Oe;Pe&&fe.add(me),W.setNodeState(me,{status:Pe?"active":"normal",isHighlighted:Q&&Pe})}),L.forEachEdge((me,J,be,we)=>{const Pe=(!ye||J.edgeKind===a)&&fe.has(be)&&fe.has(we);W.setEdgeState(me,{status:Pe?ye?"direct":"indirect":"normal"})})}else L.forEachNode(fe=>{W.setNodeState(fe,{status:"normal",isHighlighted:!1})}),L.forEachEdge(fe=>{W.setEdgeState(fe,{status:"normal"})});ee.setColor(B?`${k}cc`:`${k}00`),W.setGraphState({hasActiveSubgraph:B})},[L,x,u,e,a,i,s,o,l,d,c,k]),ae.useImperativeHandle(m,()=>({zoomIn:()=>{y.current?.getCamera().zoomIn({duration:pn(240),factor:1.5})},zoomOut:()=>{y.current?.getCamera().zoomOut({duration:pn(240),factor:1.5})},fit:()=>{y.current?.getCamera().reset({duration:pn(320)})},focus:W=>{const ee=y.current;if(!ee)return;const ne=ee.getNodeDisplayData(W);ne&&ee.getCamera().animate({x:ne.x,y:ne.y,ratio:.36},{duration:pn(420)})}}),[]),A?C.jsxs("div",{className:"h-full w-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-[var(--bg-app)]",children:[C.jsx("p",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"当前环境暂不支持 WebGL 星图渲染"}),C.jsx("p",{className:"text-xs text-[var(--ink-muted)] max-w-sm",children:A}),_?C.jsx("button",{type:"button",onClick:_,className:"px-4 h-8 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:"切换至列表视图"}):null]}):C.jsxs("div",{className:"w-full h-full relative overflow-hidden",children:[C.jsx("div",{ref:g,"aria-label":"概念星图 WebGL 画布","data-sigma-canvas":"true",className:"w-full h-full relative select-none cursor-grab active:cursor-grabbing",style:{backgroundColor:k}}),C.jsx("div",{ref:b,"aria-hidden":"true",className:"pointer-events-none absolute inset-0 overflow-hidden",children:U.slice(0,10).map(W=>C.jsxs("span",{"data-cluster-wm":W.id,className:"reader-serif pointer-events-none select-none absolute left-0 top-0 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs tracking-widest whitespace-nowrap transition-opacity duration-200",style:{opacity:0,backgroundColor:t?"rgba(27, 29, 35, 0.72)":"rgba(245, 244, 240, 0.78)",color:t?"#d8cfc0":"#564c40",border:`1px solid ${W.color}38`},children:[C.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:W.color}}),C.jsx("span",{children:W.label})]},W.id))})]})});function Vi(r){const n=r?.mastery,t=typeof r?.review_count=="number"?r.review_count:0,e=r?.retrievability,a=typeof e=="number"&&Number.isFinite(e)?Math.round(Math.max(0,Math.min(1,e))*100):null;if(!(!!n&&n!=="unseen"||a!=null||t>0))return{reviewed:!1,badgeLabel:"已收录",badgeVariant:"neutral",retrievabilityPct:null,stageSteps:0,reviewCount:0,toneColor:"var(--ink-muted)",hintText:"已收录入个人概念图谱，可结合原文持续追问梳理"};if(n==="forgotten"||n==="weak")return{reviewed:!0,badgeLabel:Ft(n),badgeVariant:n==="forgotten"?"danger":"warning",retrievabilityPct:a,stageSteps:1,reviewCount:t,toneColor:"var(--warn)",hintText:"可结合原文证据重新梳理核心脉络"};if(n==="stable"||n==="strong")return{reviewed:!0,badgeLabel:Ft(n),badgeVariant:"success",retrievabilityPct:a,stageSteps:n==="strong"?4:3,reviewCount:t,toneColor:"var(--ok)",hintText:n==="strong"?"已与多篇资料建立稳固关联":"理解结构较为稳固"};if(n==="new"||n==="learning"||n==="medium")return{reviewed:!0,badgeLabel:Ft(n),badgeVariant:"brand",retrievabilityPct:a,stageSteps:n==="medium"?2:1,reviewCount:t,toneColor:"var(--accent)",hintText:"正在形成跨文档联结，可在工作台继续深挖"};const s=a==null?1:a>=85?4:a>=70?3:a>=45?2:1,o=a==null?"brand":a>=70?"success":a>=45?"brand":"warning",l=a==null?"var(--accent)":a>=70?"var(--ok)":a>=45?"var(--accent)":"var(--warn)";return{reviewed:!0,badgeLabel:n?Ft(n):a!=null&&a<50?"待深挖":"已联结",badgeVariant:o,retrievabilityPct:a,stageSteps:s,reviewCount:t,toneColor:l,hintText:a!=null&&a<50?"可结合原文证据继续深化理解":"已与资料库建立联结，可持续深挖"}}function Yf(){const[r,n]=vs(),{data:t,isLoading:e,isError:a,error:i,refetch:s,isFetching:o}=ps(),{data:l=[]}=ms(!1),u=Qn(O=>O.resolvedTheme),d=Qn(O=>O.setImportOpen),c=Qn(O=>O.pushToast),h=r.get("concept"),{data:f,isLoading:p}=bs(h),_=ae.useRef(null),[m,g]=ae.useState("all"),[b,y]=ae.useState("all"),[v,x]=ae.useState(1),[T,A]=ae.useState(!1),[w,R]=ae.useState(!1),[D,G]=ae.useState(0),[k,S]=ae.useState(1),[N,z]=ae.useState(!0),[P,E]=ae.useState(""),[L,F]=ae.useState("canvas"),[M,V]=ae.useState(!0),[H,U]=ae.useState([]),[q,W]=ae.useState({}),[ee,ne]=ae.useState(!1),[le,ge]=ae.useState(""),[oe,te]=ae.useState(""),[se,ye]=ae.useState(!1),[Q,K]=ae.useState(""),[B,fe]=ae.useState(null),[ve,me]=ae.useState(!1),J=t?.concepts??[],be=t?.links??[],we=t?.domains??[],Oe=ae.useMemo(()=>J.map(O=>({value:O.id,label:O.canonical_label})),[J]),Pe=ae.useMemo(()=>{const O=new Map;for(const he of we)O.set(he.id,he.name);return O},[we]),ke=ae.useMemo(()=>[...J].sort((O,he)=>{const Le=O.created_at||"",ct=he.created_at||"";return Le&&ct&&Le!==ct?Le.localeCompare(ct):(he.mention_count??0)-(O.mention_count??0)}),[J]),Fe=ae.useMemo(()=>ke.map(O=>O.id),[ke]);ae.useEffect(()=>{if(!w||!T||Fe.length===0)return;const O=Math.max(1,Math.ceil(Fe.length/40)),he=Math.round(190/k),Le=window.setInterval(()=>{G(ct=>ct>=Fe.length?(R(!1),Fe.length):Math.min(Fe.length,ct+O))},he);return()=>window.clearInterval(Le)},[w,T,Fe.length,k]);const ue=ke.length>0?Math.min(ke.length,Math.max(1,D)):0,Se=ae.useMemo(()=>!T||ue===0?null:new Set(Fe.slice(0,ue)),[T,Fe,ue]),j=ae.useMemo(()=>!T||ue===0?null:ke[ue-1]??null,[T,ke,ue]);ae.useEffect(()=>{!T||!N||!j||_.current?.focus(j.id)},[T,N,j]);const ie=ae.useMemo(()=>{if(!j)return null;const O=q[j.id];if(O)return O;if(j.domain_id){const he=Pe.get(j.domain_id);if(he)return{label:he,color:"var(--accent)"}}return null},[j,q,Pe]),re=ae.useMemo(()=>J.find(O=>O.id===h)??null,[J,h]),pe=ae.useMemo(()=>{if(!re)return null;const O=q[re.id];if(O)return O;if(re.domain_id){const he=Pe.get(re.domain_id);if(he)return{label:he,color:"var(--accent)"}}return null},[re,q,Pe]),Te=ae.useMemo(()=>{if(!re)return null;const O=f?.concept?.mastery??re.mastery;return Vi(O)},[re,f]),Re=ae.useMemo(()=>{const O=P.trim().toLowerCase();return J.filter(he=>{if(m!=="all"){if(m.startsWith("louvain-")){const Le=q[he.id];if(Le&&Le.id!==m)return!1}else if((he.domain_id||"unassigned")!==m)return!1}return O?he.canonical_label.toLowerCase().includes(O)||(he.summary||he.description||"").toLowerCase().includes(O):!0})},[J,q,m,P]),Ne=ae.useMemo(()=>{const O=P.trim().toLowerCase();return O?J.filter(he=>he.canonical_label.toLowerCase().includes(O)).slice(0,6):[]},[J,P]),Ce=ae.useCallback(O=>{const he=new URLSearchParams(r);O?he.set("concept",O.id):he.delete("concept"),n(he,{replace:!0}),O&&_.current?.focus(O.id)},[r,n]);ae.useEffect(()=>{if(!re||ee)return;const O=he=>{if(he.key!=="Escape"||he.defaultPrevented)return;const Le=he.target;Le&&(Le.tagName==="INPUT"||Le.tagName==="TEXTAREA"||Le.isContentEditable)||Ce(null)};return window.addEventListener("keydown",O),()=>window.removeEventListener("keydown",O)},[re,ee,Ce]);const Ue=async()=>{if(!le||!oe||le===oe){K("请选择两个不同的起点和终点概念。");return}ye(!0),K("");try{const O=await ba.conceptPath(le,oe);fe({labels:O.path.map(he=>he.canonical_label),nodeIds:O.path.map(he=>he.id),edgeIds:O.relations.map(he=>he.id),explanation:O.explanation||""})}catch(O){fe(null),K(er(O,"这两个概念之间暂未找到连通路径。"))}finally{ye(!1)}},nt=async()=>{me(!0);try{await ba.galaxyDomainRefresh(),await s(),c({kind:"success",title:"已提交领域聚类刷新"})}catch(O){c({kind:"error",title:"领域刷新失败",description:er(O)})}finally{me(!1)}};return C.jsx(Is,{children:C.jsxs("div",{className:"flex flex-col h-full min-h-0 overflow-hidden bg-[var(--bg-app)]",children:[C.jsx(ys,{title:"概念星图",subtitle:J.length>0?`${J.length} 概念 · ${be.length} 连线`:void 0,center:J.length>0?C.jsx(xa,{value:L,onValueChange:F,ariaLabel:"切换星图画布或列表视图",items:[{value:"canvas",label:"星图",icon:C.jsx(fa,{className:"h-3.5 w-3.5"})},{value:"list",label:"列表",icon:C.jsx(Fs,{className:"h-3.5 w-3.5"})}]}):void 0,actions:J.length>0?C.jsxs(C.Fragment,{children:[C.jsxs(ks,{open:ee,onOpenChange:ne,children:[C.jsx(Ls,{asChild:!0,children:C.jsxs(ot,{size:"sm",variant:ee||B?"secondary":"ghost",disabled:J.length<2,children:[C.jsx(Ms,{className:"h-3.5 w-3.5"}),"路径探索"]})}),C.jsxs(Ps,{align:"end",side:"bottom",sideOffset:8,className:"w-80 space-y-2.5",style:{maxWidth:"calc(100vw - 2rem)"},children:[C.jsxs("div",{className:"flex items-center justify-between",children:[C.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念最短路径探索"}),C.jsx("button",{type:"button","aria-label":"关闭路径探索",onClick:()=>ne(!1),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(qt,{className:"h-3.5 w-3.5"})})]}),C.jsxs("div",{className:"grid grid-cols-1 gap-2",children:[C.jsx(ya,{ariaLabel:"起点概念",value:J.some(O=>O.id===le)?le:"",onValueChange:ge,options:Oe,placeholder:"选择起点概念…"}),C.jsx(ya,{ariaLabel:"终点概念",value:J.some(O=>O.id===oe)?oe:"",onValueChange:te,options:Oe,placeholder:"选择终点概念…"})]}),C.jsxs("div",{className:"flex items-center gap-2",children:[C.jsxs(ot,{size:"sm",variant:"primary",disabled:se,onClick:()=>{Ue()},children:[se?C.jsx(Jn,{className:"h-3 w-3 animate-spin"}):null,"查找路径"]}),B?C.jsx(ot,{size:"sm",variant:"ghost",onClick:()=>{fe(null),K("")},children:"清除高亮"}):null]}),Q?C.jsx("p",{className:"text-xs text-[var(--danger)]",children:Q}):null,B?C.jsxs("div",{className:"rounded-xl bg-[var(--accent-soft)] p-2.5 text-xs text-[var(--ink-secondary)]",children:[C.jsx("p",{className:"font-medium text-[var(--accent)]",children:B.labels.join(" → ")}),B.explanation?C.jsx("p",{className:"mt-1 text-xs leading-relaxed",children:B.explanation}):null]}):null]})]}),L==="canvas"?C.jsxs(ot,{size:"sm",variant:T?"secondary":"ghost",disabled:J.length<2,onClick:()=>{T?(A(!1),R(!1)):(Ce(null),fe(null),G(1),A(!0),R(!0))},children:[w?C.jsx(_a,{className:"h-3.5 w-3.5"}):C.jsx(Ta,{className:"h-3.5 w-3.5"}),"生长回放"]}):null]}):void 0}),C.jsxs("div",{className:"flex-1 min-h-0 flex overflow-hidden",children:[C.jsxs("div",{className:"flex-1 min-w-0 h-full relative overflow-hidden",children:[e?C.jsxs("div",{className:"h-full flex items-center justify-center gap-2 text-xs text-[var(--ink-muted)]",children:[C.jsx(Jn,{className:"h-4 w-4 animate-spin"}),"正在构建 WebGL 概念星图…"]}):a?C.jsx(ga,{icon:C.jsx(xs,{className:"h-5 w-5 text-[var(--danger)]"}),title:"星图读取失败",description:er(i),action:C.jsx(ot,{size:"sm",onClick:()=>{s()},children:"重试"})}):J.length===0?C.jsx("div",{className:"h-full flex items-center justify-center p-6",children:C.jsx(ga,{illustration:C.jsx(Cs,{}),title:l.length>0?"概念星图尚未点亮":"还没有全局概念",description:l.length>0?`资料库已有 ${l.length} 份资料，尚未提取跨文档概念脉络。打开任意资料并点击顶栏「提取线索」，即可将核心概念与跨文档关联汇聚到星图中。`:"导入资料并生成知识脉络后，跨文档的概念网络会自动在这里汇聚成概念星图。",action:C.jsxs("div",{className:"flex flex-col items-center gap-3.5 max-w-lg",children:[l.length>0?C.jsx("div",{className:"flex flex-wrap items-center justify-center gap-1.5",children:l.slice(0,5).map(O=>{const he=_s(O);return C.jsxs(bt,{to:`/sources/${encodeURIComponent(O.id)}`,className:"inline-flex items-center gap-1.5 max-w-48 h-7 px-2.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors",children:[C.jsx(Xt,{className:"h-3 w-3 text-[var(--accent)] shrink-0"}),C.jsx("span",{className:"truncate",children:he.displayTitle})]},O.id)})}):null,C.jsxs("div",{className:"flex flex-wrap items-center justify-center gap-2",children:[l.length>0?C.jsxs(bt,{to:`/sources/${encodeURIComponent(l[0].id)}`,className:"inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium hover:opacity-90 transition-opacity",children:[C.jsx(Xt,{className:"h-3.5 w-3.5"}),"打开资料并提取线索"]}):C.jsxs(ot,{variant:"primary",size:"sm",onClick:()=>d(!0),children:[C.jsx(va,{className:"h-3.5 w-3.5"}),"导入资料"]}),C.jsxs(bt,{to:"/sources",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:["前往资料库",l.length>0?` (${l.length})`:""]}),C.jsx(bt,{to:"/knowledge",className:"inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[var(--border-default)] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:"前往线索白板"})]})]})})}):L==="list"?C.jsxs("div",{className:"h-full overflow-y-auto py-6 px-4 sm:px-8 max-w-4xl mx-auto space-y-3",children:[C.jsxs("div",{className:"v2-paper-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5",children:[C.jsxs("label",{className:"relative flex-1 min-w-48",children:[C.jsx(pa,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),C.jsx("input",{value:P,onChange:O=>E(O.target.value),placeholder:"筛选列表中的概念或摘要…","aria-label":"筛选星图概念列表",className:"w-full h-8 pl-8 pr-7 rounded-full bg-[var(--bg-app)] border border-[var(--border-default)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),P?C.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>E(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:C.jsx(qt,{className:"h-3 w-3"})}):null]}),C.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[H.length>0?C.jsxs(C.Fragment,{children:[C.jsxs("button",{type:"button",onClick:()=>g("all"),className:qe("px-2.5 py-1 rounded-full text-xs border transition-colors",m==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",J.length]}),H.slice(0,6).map(O=>{const he=m===O.id;return C.jsxs("button",{type:"button",onClick:()=>g(he?"all":O.id),className:qe("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs border transition-colors max-w-36",he?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[C.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:O.color}}),C.jsx("span",{className:"truncate",children:O.label})]},O.id)})]}):null,C.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums pl-1",children:["共 ",Re.length," 项"]})]})]}),C.jsx("div",{className:"v2-paper-card rounded-2xl divide-y divide-[var(--border-default)] overflow-hidden",children:Re.length===0?C.jsx("div",{className:"px-5 py-10 text-center text-xs text-[var(--ink-muted)]",children:"没有匹配当前筛选条件的概念，可清空搜索或切回「全部」。"}):Re.map(O=>{const he=O.id===h,Le=Vi(O.mastery);return C.jsxs("button",{type:"button",onClick:()=>Ce(O),className:qe("w-full text-left px-5 py-3 flex items-center justify-between gap-3 transition-colors",he?"bg-[var(--accent-soft)]":"hover:bg-[var(--bg-subtle)]"),children:[C.jsxs("div",{className:"min-w-0",children:[C.jsx("p",{className:"text-sm font-medium text-[var(--ink-primary)] truncate",children:O.canonical_label}),O.summary||O.description?C.jsx("p",{className:"mt-0.5 text-xs text-[var(--ink-secondary)] line-clamp-1",children:O.summary||O.description}):null]}),C.jsxs("div",{className:"flex items-center gap-2 shrink-0",children:[C.jsx(Yt,{variant:Le.badgeVariant,children:Le.retrievabilityPct!=null?`${Le.badgeLabel} ${Le.retrievabilityPct}%`:Le.badgeLabel}),C.jsxs("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:[O.mention_count??0," 次提及"]})]})]},O.id)})})]}):C.jsx(Lf,{ref:_,data:t,dark:u==="dark",domainFilter:m,edgeKindFilter:b,egoDepth:v,timelapseVisibleIds:Se,timelapseHighlightId:T?j?.id??null:null,query:P,selectedId:h,pathNodeIds:B?.nodeIds??[],pathEdgeIds:B?.edgeIds??[],onSelect:Ce,onCommunitiesChange:U,onConceptCommunityMapChange:W,onFallbackList:()=>F("list")}),J.length>0&&L==="canvas"?C.jsxs("aside",{"aria-label":"星图图例与搜索",className:"absolute top-3.5 right-3.5 z-10 w-64 sm:w-72 v2-glass-bar rounded-2xl text-[var(--ink-primary)] overflow-hidden",style:{maxWidth:"calc(100vw - 1.75rem)"},children:[C.jsxs("div",{className:"px-3.5 py-2.5 flex items-center justify-between border-b border-[var(--border-default)]",children:[C.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"星图概览"}),C.jsxs("div",{className:"flex items-center gap-0.5",children:[C.jsx(Qe,{label:"刷新领域聚类",side:"bottom",children:C.jsx("button",{type:"button","aria-label":"刷新领域聚类",disabled:ve,onClick:()=>{nt()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(Xt,{className:qe("h-3.5 w-3.5",ve&&"animate-spin")})})}),C.jsx(Qe,{label:"重新加载",side:"bottom",children:C.jsx("button",{type:"button","aria-label":"重新加载星图",disabled:o,onClick:()=>{s()},className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(Ts,{className:qe("h-3.5 w-3.5",o&&"animate-spin")})})}),C.jsx(Qe,{label:M?"折叠图例":"展开图例",side:"bottom",children:C.jsx("button",{type:"button","aria-label":M?"折叠图例":"展开图例",onClick:()=>V(O=>!O),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:M?C.jsx(Ss,{className:"h-3.5 w-3.5"}):C.jsx(Es,{className:"h-3.5 w-3.5"})})})]})]}),M?C.jsxs("div",{className:"p-3.5 space-y-3 text-xs",children:[C.jsxs("p",{className:"text-xs leading-relaxed text-[var(--ink-secondary)] tabular-nums",children:["共 ",C.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:J.length})," 颗概念星辰、"," ",C.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:be.length})," 条脉络连线与"," ",C.jsx("strong",{className:"text-[var(--ink-primary)] font-semibold",children:H.length})," 片星域。"]}),C.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-2",children:[C.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"星域与状态图例"}),C.jsxs("div",{className:"flex items-start gap-2",children:[C.jsx("span",{"aria-hidden":"true",className:"mt-1 inline-block h-3 w-3 rotate-45 border-2 border-[var(--ink-primary)] bg-transparent shrink-0"}),C.jsxs("div",{className:"leading-snug space-y-1",children:[C.jsx("p",{className:"font-medium text-[var(--ink-primary)]",children:"知识概念节点"}),C.jsx("p",{className:"text-xs text-[var(--ink-muted)]",children:"矿石色：领域 / 社区 · 大小：关联与提及"}),C.jsxs("div",{className:"flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-xs text-[var(--ink-secondary)]",children:[C.jsxs("span",{className:"inline-flex items-center gap-1",children:[C.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--warn)] inline-block"}),"待深挖"]}),C.jsxs("span",{className:"inline-flex items-center gap-1",children:[C.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border-2 border-[var(--ok)] inline-block"}),"已稳固"]}),C.jsxs("span",{className:"inline-flex items-center gap-1",children:[C.jsx("i",{className:"h-2.5 w-2.5 rotate-45 border border-[var(--border-strong)] inline-block"}),"仅收录"]})]})]})]}),H.length>0?C.jsxs("div",{className:"flex flex-wrap gap-1 pt-0.5 max-h-24 overflow-y-auto",children:[C.jsxs("button",{type:"button",onClick:()=>g("all"),className:qe("px-2 py-0.5 rounded-full text-xs border transition-colors",m==="all"?"border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-surface)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:["全部 ",J.length]}),H.slice(0,8).map(O=>{const he=m===O.id;return C.jsxs("button",{type:"button",onClick:()=>g(he?"all":O.id),className:qe("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors max-w-36",he?"border-[var(--ink-primary)] bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"border-[var(--border-default)] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[C.jsx("i",{className:"h-2 w-2 rounded-full shrink-0",style:{backgroundColor:O.color}}),C.jsx("span",{className:"truncate",children:O.label}),C.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums",children:O.count})]},O.id)})]}):null]}),C.jsxs("div",{className:"pt-2.5 border-t border-[var(--border-default)] space-y-1.5",children:[C.jsxs("div",{className:"flex items-center justify-between",children:[C.jsx("p",{className:"text-xs font-medium text-[var(--ink-muted)]",children:"关系边筛选"}),b!=="all"?C.jsx("button",{type:"button",onClick:()=>y("all"),className:"text-xs text-[var(--accent)] hover:underline",children:"显示全部"}):null]}),C.jsxs("button",{type:"button","aria-pressed":b==="directed",onClick:()=>y(O=>O==="directed"?"all":"directed"),className:qe("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",b==="directed"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[C.jsxs("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:[C.jsx("line",{x1:"1",y1:"5",x2:"19",y2:"5",stroke:zn.directed,strokeWidth:"1.8"}),C.jsx("polygon",{points:"18,2 25,5 18,8",fill:zn.directed})]}),C.jsx("span",{children:"A 指向 B（前置 / 因果 / 支撑）"})]}),C.jsxs("button",{type:"button","aria-pressed":b==="undirected",onClick:()=>y(O=>O==="undirected"?"all":"undirected"),className:qe("w-full flex items-center gap-2 px-1.5 py-1 rounded-lg text-xs transition-colors text-left",b==="undirected"?"bg-[var(--bg-active)] text-[var(--ink-primary)] font-medium":"text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"),children:[C.jsx("svg",{width:"26",height:"10",viewBox:"0 0 26 10",className:"shrink-0","aria-hidden":"true",children:C.jsx("line",{x1:"1",y1:"5",x2:"24",y2:"5",stroke:zn.undirected,strokeWidth:"1.8"})}),C.jsx("span",{children:"A 与 B 关联 / 跨篇共现"})]})]}),C.jsxs("div",{className:"pt-2 border-t border-[var(--border-default)] space-y-1.5",children:[C.jsxs("label",{className:"relative block",children:[C.jsx(pa,{className:"h-3.5 w-3.5 text-[var(--ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"}),C.jsx("input",{value:P,onChange:O=>E(O.target.value),placeholder:"搜索概念…","aria-label":"搜索星图概念",className:"w-full h-8 pl-8 pr-7 rounded-lg bg-[var(--bg-app)] border border-[var(--border-strong)] text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"}),P?C.jsx("button",{type:"button","aria-label":"清空搜索",onClick:()=>E(""),className:"absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]",children:C.jsx(qt,{className:"h-3 w-3"})}):null]}),Ne.length>0?C.jsx("ul",{className:"rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] divide-y divide-[var(--border-default)] max-h-36 overflow-y-auto",children:Ne.map(O=>C.jsx("li",{children:C.jsxs("button",{type:"button",onClick:()=>{Ce(O),E("")},className:"w-full text-left px-2.5 py-1.5 text-xs text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2",children:[C.jsx("span",{className:"truncate",children:O.canonical_label}),C.jsx("span",{className:"text-xs text-[var(--ink-muted)] tabular-nums shrink-0",children:O.mention_count??0})]})},O.id))}):null]})]}):null]}):null,T&&L==="canvas"&&ke.length>0?C.jsx("div",{className:"absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-full max-w-md sm:max-w-lg px-3 pointer-events-none",children:C.jsxs("div",{className:"pointer-events-auto v2-glass-bar rounded-2xl px-4 py-3 space-y-2.5 shadow-lg v2-spotlight-enter",children:[j?C.jsxs("div",{"aria-live":"polite",className:"flex items-center justify-between gap-3 border-b border-[var(--border-default)] pb-2",children:[C.jsxs("div",{className:"min-w-0 flex items-center gap-2",children:[C.jsx(Xt,{className:qe("h-3.5 w-3.5 shrink-0",w&&"v2-star-twinkle"),style:{color:ie?.color??"var(--warm)"}}),C.jsxs("div",{className:"min-w-0 flex items-center gap-1.5",children:[C.jsx("span",{className:"text-xs font-medium text-[var(--warm)] shrink-0",children:ue>=ke.length&&!w?"星图已点亮":"刚刚点亮"}),C.jsx("span",{className:"text-xs text-[var(--ink-muted)] shrink-0","aria-hidden":"true",children:"·"}),C.jsx(Qe,{label:`定位并查看「${j.canonical_label}」`,side:"top",children:C.jsxs("button",{type:"button",onClick:()=>{A(!1),R(!1),Ce(j)},className:"reader-serif text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] truncate transition-colors",children:["「",j.canonical_label,"」"]})}),ie?C.jsxs("span",{className:"hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-xs text-[var(--ink-secondary)] shrink-0 max-w-32",children:[C.jsx("i",{className:"h-1.5 w-1.5 rotate-45 shrink-0",style:{backgroundColor:ie.color}}),C.jsx("span",{className:"truncate",children:ie.label})]}):null,j.created_at?C.jsx("span",{className:"hidden md:inline text-[11px] text-[var(--ink-muted)] tabular-nums shrink-0",children:ws(j.created_at)}):null]})]}),C.jsxs("span",{className:"text-xs font-medium text-[var(--ink-secondary)] tabular-nums shrink-0",children:[ue," / ",ke.length," 颗星辰"]})]}):null,C.jsxs("div",{className:"flex items-center gap-2",children:[C.jsx("button",{type:"button","aria-label":w?"暂停回放":"继续回放",onClick:()=>{!w&&ue>=ke.length&&G(1),R(O=>!O)},className:"h-7 w-7 inline-flex items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] shrink-0",children:w?C.jsx(_a,{className:"h-3.5 w-3.5"}):C.jsx(Ta,{className:"h-3.5 w-3.5"})}),C.jsx("input",{type:"range","aria-label":"星图生长时间轴",min:1,max:ke.length,value:ue,onChange:O=>{R(!1),G(Number(O.target.value))},className:"flex-1 accent-[var(--accent)] cursor-pointer"}),C.jsx("div",{className:"inline-flex p-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] text-[11px] tabular-nums shrink-0",children:[.5,1,2].map(O=>C.jsxs("button",{type:"button",onClick:()=>S(O),className:qe("px-1.5 h-5 rounded-full transition-colors",k===O?"bg-[var(--bg-surface)] text-[var(--accent)] font-semibold shadow-xs":"text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"),children:[O,"x"]},O))}),C.jsx(Qe,{label:N?"已开启镜头跟随点亮星辰":"开启镜头自动跟随",side:"top",children:C.jsx("button",{type:"button","aria-label":"镜头跟随","aria-pressed":N,onClick:()=>z(O=>!O),className:qe("v2-pressable p-1.5 rounded-full transition-colors",N?"bg-[var(--accent-soft)] text-[var(--accent)]":"text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]"),children:C.jsx(zs,{className:"h-3.5 w-3.5"})})}),C.jsx(Qe,{label:"重新播放",side:"top",children:C.jsx("button",{type:"button","aria-label":"重新播放",onClick:()=>{G(1),R(!0)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(As,{className:"h-3.5 w-3.5"})})}),C.jsx(Qe,{label:"退出回放",side:"top",children:C.jsx("button",{type:"button","aria-label":"退出回放",onClick:()=>{A(!1),R(!1)},className:"v2-pressable p-1.5 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(qt,{className:"h-3.5 w-3.5"})})})]})]})}):null,J.length>0&&L==="canvas"?C.jsxs("div",{className:"absolute bottom-4 right-4 z-10 v2-glass-bar flex items-center gap-0.5 p-1 rounded-full",children:[C.jsx(Qe,{label:"缩小星图",side:"top",children:C.jsx(ot,{size:"icon",variant:"ghost","aria-label":"缩小星图",onClick:()=>_.current?.zoomOut(),className:"h-7 w-7",children:C.jsx(Rs,{className:"h-3.5 w-3.5"})})}),C.jsx(Qe,{label:"放大星图",side:"top",children:C.jsx(ot,{size:"icon",variant:"ghost","aria-label":"放大星图",onClick:()=>_.current?.zoomIn(),className:"h-7 w-7",children:C.jsx(va,{className:"h-3.5 w-3.5"})})}),C.jsx(Qe,{label:"适配视野",side:"top",children:C.jsx(ot,{size:"icon",variant:"ghost","aria-label":"适配视野",onClick:()=>_.current?.fit(),className:"h-7 w-7",children:C.jsx(Ns,{className:"h-3.5 w-3.5"})})})]}):null]}),re&&Te?C.jsxs("aside",{"aria-label":"概念详情","data-side":"right","data-state":"open",className:"v2-sheet-content w-80 shrink-0 border-l border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col overflow-hidden",children:[C.jsxs("div",{className:"h-11 px-4 flex items-center justify-between border-b border-[var(--border-default)] shrink-0",children:[C.jsx("span",{className:"reader-serif text-sm font-semibold text-[var(--ink-primary)]",children:"概念详情"}),C.jsx(Qe,{label:"关闭概念详情",side:"left",children:C.jsx("button",{type:"button","aria-label":"关闭概念详情",onClick:()=>Ce(null),className:"v2-pressable p-1 rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-hover)]",children:C.jsx(qt,{className:"h-4 w-4"})})})]}),C.jsxs("div",{className:"flex-1 overflow-y-auto p-4 space-y-4",children:[C.jsxs("div",{className:"space-y-2",children:[C.jsx("h3",{className:"reader-serif text-lg font-semibold text-[var(--ink-primary)] leading-snug",children:re.canonical_label}),C.jsxs("div",{className:"flex flex-wrap items-center gap-1.5",children:[pe?C.jsxs(Yt,{variant:"neutral",children:[C.jsx("i",{className:"h-1.5 w-1.5 rotate-45 inline-block shrink-0",style:{backgroundColor:pe.color}}),C.jsx("span",{className:"truncate max-w-36",children:pe.label})]}):null,C.jsx(Yt,{variant:Te.badgeVariant,children:Te.badgeLabel}),C.jsxs(Yt,{variant:"neutral",className:"tabular-nums",children:["提及 ",re.mention_count??0," 次"]})]})]}),C.jsxs("section",{"aria-label":"概念深挖与伴读入口",className:"v2-section-group p-3.5 space-y-3",children:[C.jsxs("div",{className:"flex items-center justify-between gap-2",children:[C.jsx("span",{className:"text-xs font-medium text-[var(--ink-secondary)]",children:"关联度与研读入口"}),C.jsxs("span",{className:"text-xs font-semibold tabular-nums text-[var(--ink-primary)]",children:["出现 ",re.mention_count??0," 次"]})]}),C.jsx("p",{className:"text-xs text-[var(--ink-muted)] leading-relaxed",children:"在个人资料库中追问该概念的来龙去脉，或直接跳转下方来源白板核对原文证据。"}),C.jsxs("div",{className:"space-y-2",children:[C.jsxs(bt,{to:`/ask?question=${encodeURIComponent(`请结合我的全部资料，系统梳理「${re.canonical_label}」的定义、核心机制、关联概念与原文依据。`)}`,className:"v2-pressable w-full h-9 px-3.5 rounded-full inline-flex items-center justify-center gap-2 text-xs font-semibold bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors",children:[C.jsx(Xt,{className:"h-3.5 w-3.5"}),C.jsx("span",{children:"AI 伴读深挖此概念"}),C.jsx(Ds,{className:"h-3.5 w-3.5"})]}),f&&f.mentions.length>0?C.jsxs(bt,{to:ma({graph:f.mentions[0].graph_id,focus:f.mentions[0].node_id}),className:"v2-pressable w-full h-8 px-3 rounded-full inline-flex items-center justify-center gap-1.5 text-xs font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-hover)] transition-colors",children:[C.jsx(fa,{className:"h-3.5 w-3.5 text-[var(--accent)]"}),C.jsx("span",{children:"在白板中定位此概念"})]}):null]})]}),L==="canvas"?C.jsxs("div",{className:"flex items-center justify-between gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1.5",children:[C.jsx("span",{className:"pl-1.5 text-xs text-[var(--ink-secondary)]",children:"星团聚焦范围"}),C.jsx(xa,{value:String(v),onValueChange:O=>x(Number(O)),ariaLabel:"星团聚焦范围",items:[{value:"1",label:"1 跳邻域"},{value:"2",label:"2 跳邻域"}]})]}):null,re.summary||re.description?C.jsx("p",{className:"text-sm text-[var(--ink-secondary)] leading-relaxed",children:re.summary||re.description}):null,p?C.jsxs("div",{className:"py-4 flex items-center gap-2 text-xs text-[var(--ink-muted)]",children:[C.jsx(Jn,{className:"h-3.5 w-3.5 animate-spin"}),"加载出处与关联…"]}):f?C.jsxs(C.Fragment,{children:[f.mentions.length>0?C.jsxs("div",{className:"space-y-2",children:[C.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["来源出处（",f.mentions.length,"）"]}),C.jsx("ul",{className:"space-y-1.5",children:f.mentions.map(O=>C.jsx("li",{children:C.jsxs(bt,{to:ma({graph:O.graph_id,focus:O.node_id}),className:"v2-paper-card block p-2.5 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors",children:[C.jsxs("div",{className:"flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-primary)]",children:[C.jsx("span",{className:"truncate",children:O.graph_title}),C.jsx(Gs,{className:"h-3 w-3 text-[var(--ink-muted)] shrink-0"})]}),O.note?C.jsx("p",{className:"mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2",children:O.note}):null]})},`${O.graph_id}-${O.node_id}`))})]}):null,f.links.length>0?C.jsxs("div",{className:"space-y-2",children:[C.jsxs("p",{className:"text-xs font-medium text-[var(--ink-muted)] tabular-nums",children:["相连概念（",f.links.length,"）"]}),C.jsx("div",{className:"space-y-1.5",children:f.links.slice(0,12).map(O=>{const he=O.from_concept===re.id?O.to_concept:O.from_concept,Le=J.find(ct=>ct.id===he);return Le?C.jsxs("button",{type:"button",onClick:()=>Ce(Le),className:"v2-paper-card v2-pressable w-full text-left px-3 py-2 rounded-xl hover:bg-[var(--bg-subtle)] text-xs flex items-center justify-between gap-2",children:[C.jsx("span",{className:"truncate font-medium text-[var(--ink-primary)]",children:Le.canonical_label}),C.jsx(Yt,{variant:"brand",children:qi(O.relation_type)})]},O.id):null})})]}):null]}):null]})]}):null]})]})})}export{Yf as default};
