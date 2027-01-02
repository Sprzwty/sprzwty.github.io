import{h as t,u as x,j as e,B as l,J as u}from"./index-CD7vKubG.js";import{C as n,a as i}from"./card-CWZwz2L9.js";import{S as h}from"./separator-BBzJAERR.js";import{u as g}from"./useDocumentTitle-2rOHDRRS.js";/**
 * @license lucide-react v0.487.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["polyline",{points:"12 6 12 12 16 14",key:"68esgv"}]],j=t("clock",p);/**
 * @license lucide-react v0.487.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=[["rect",{width:"20",height:"16",x:"2",y:"4",rx:"2",key:"18n3k1"}],["path",{d:"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7",key:"1ocrg3"}]],N=t("mail",f);/**
 * @license lucide-react v0.487.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=[["path",{d:"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",key:"1lielz"}]],v=t("message-square",y),r="sprzwty@gmail.com";function w(){const{t:s}=x();g(s.nav.contact,s.contact.subtitle);const a=[{icon:N,label:s.contact.email,value:r},{icon:j,label:s.contact.responseTime,value:s.contact.responseTimeValue},{icon:v,label:s.contact.openTo,value:s.contact.openToValue}];return e.jsxs("div",{className:"site-container-editorial py-12 sm:py-16",children:[e.jsxs("div",{className:"max-w-2xl mb-10",children:[e.jsx("h1",{className:"text-3xl sm:text-4xl tracking-tight text-foreground",children:s.contact.title}),e.jsx("p",{className:"mt-3 text-muted-foreground leading-relaxed",children:s.contact.subtitle})]}),e.jsxs("div",{className:"grid grid-cols-1 lg:grid-cols-2 gap-6 items-start",children:[e.jsx(n,{children:e.jsxs(i,{className:"flex flex-col gap-6 py-8",children:[a.map(({icon:o,label:c,value:d},m)=>e.jsxs("div",{children:[e.jsxs("div",{className:"flex items-start gap-4",children:[e.jsx("div",{className:"size-10 rounded-lg bg-muted flex items-center justify-center shrink-0",children:e.jsx(o,{className:"size-5 text-foreground"})}),e.jsxs("div",{children:[e.jsx("p",{className:"text-sm font-medium text-foreground",children:c}),e.jsx("p",{className:"text-sm mt-0.5 text-muted-foreground",children:d})]})]}),m<a.length-1&&e.jsx(h,{className:"mt-6"})]},c)),e.jsx(l,{size:"lg",className:"w-full",asChild:!0,children:e.jsx("a",{href:`mailto:${r}`,children:s.contact.send})})]})}),e.jsx(n,{children:e.jsxs(i,{className:"py-8",children:[e.jsxs("div",{className:"flex items-center gap-2",children:[e.jsx(u,{className:"size-4 text-brand"}),e.jsx("h2",{className:"text-foreground font-medium",children:s.contact.newsletterTitle})]}),e.jsx("p",{className:"text-sm mt-2 mb-4 text-muted-foreground leading-relaxed",children:s.contact.newsletterDesc}),e.jsx(l,{variant:"outline",asChild:!0,children:e.jsx("a",{href:"/feed.xml",children:s.contact.subscribe})})]})})]})]})}export{w as ContactPage};
