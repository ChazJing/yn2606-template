// New, original point-sprite materials for 3D-positioned ornaments.
// Bubble highlights use additive blending, leaving the center genuinely clear.
if (vVariant == 4) {
  if (uBubblePass < 0.5) discard;
  float rr = length(p);
  if (rr > 0.97) discard;
  float edge = exp(-pow((rr - 0.86) * 12.0, 2.0));
  float silk = exp(-pow((rr - 0.78) * 6.0, 2.0)) * 0.16;
  float az = atan(p.y,p.x);
  vec3 iridescence = mix(mix(AURORA, PLATINUM, .4), mix(BLUSH, IVORY, .25), .5 + .5*sin(az*2.4+vHue*6.28));
  float spec = exp(-dot(p-vec2(-.33,.46),p-vec2(-.33,.46))*85.0);
  float arc = exp(-pow((rr-.81)*15.0,2.0)) * pow(max(0.0,cos(az-2.12)),18.0);
  float glint = exp(-dot(p-vec2(.43,-.43),p-vec2(.43,-.43))*110.0);
  vec3 light = iridescence * (edge*.85 + silk + .035*(1.0-rr)) + IVORY*(spec*1.4+arc*.68+glint*.75);
  outColor = vec4(light * vColor, 1.0);
  return;
}
if (uBubblePass > 0.5) discard;

// Dimensional five-point stars; alternating facets look like cut metal/glass.
if (vVariant == 5) {
  float rr = length(p);
  float a = atan(p.y,p.x)-PI*.5;
  float d = abs(mod(a+PI*.2,PI*.4)-PI*.2);
  float edgeR = .94*.43*sin(PI*.2)/max(.001,.43*sin(PI*.2-d)+.94*sin(d));
  float alpha = 1.0-smoothstep(edgeR-.055,edgeR,rr);
  if (alpha <= 0.0) discard;
  float facet = .52+.48*abs(sin(a*5.0));
  vec3 hue = mix(mix(GOLD, IVORY, .25), mix(AURORA, PLATINUM, .4), step(.56,vHue));
  float bevel = exp(-pow((rr-edgeR+.035)*25.0,2.0));
  outColor=vec4((hue*(.48+.58*facet+.42*(1.0-rr))+IVORY*bevel*.78)*vColor,alpha);
  return;
}

// Iridescent satin balloons with a tiny knot, highlights and a curved thread.
if (vVariant == 6) {
  vec2 q = (p-vec2(0.,.18))/vec2(.68,.77);
  float r2 = dot(q,q);
  float knot = max(abs(p.x)*1.4+(p.y+.63)*.4-.115,abs(p.y+.63)-.08);
  float line = abs(p.x-.075*sin((p.y+.7)*18.0));
  bool stringPart = p.y < -.65 && p.y > -.98 && line < .018;
  if (r2 > 1.0 && knot > 0.0 && !stringPart) discard;
  vec3 hue = mix(mix(BAUBLE_SOFT,ROSE,.22),mix(AURORA,PLATINUM,.45),vHue);
  if (r2>1.0) {
    outColor=vec4(mix(hue,IVORY,.4)*vColor,stringPart?.54:.95);
    return;
  }
  float z = sqrt(max(0.,1.0-r2));
  float key = max(0.,dot(vec3(q,z),normalize(vec3(-.5,.6,.8))));
  vec2 soft = (q-vec2(-.32,.38))*vec2(1.,.65);
  float spec = exp(-dot(soft,soft)*24.);
  float rim = pow(1.-z,2.2);
  outColor = vec4((hue*(.22+.65*key)+mix(IVORY,AURORA,.2)*(.62*rim + 1.15*spec))*vColor, 1.-smoothstep(.9,1.,r2));
  return;
}

// Crystal pendants with cool facets and a thin bright bevel.
if (vVariant == 7) {
  float shape = abs(p.x)*1.7+abs(p.y)*1.08;
  if (shape>1.) discard;
  float a = atan(p.y,p.x);
  vec3 hue = mix(PLATINUM,mix(AURORA,BLUSH,.42),vHue);
  float facet = .32+.68*abs(sin(a*2.+.65));
  float bevel = smoothstep(.72,.95,shape);
  float mid = exp(-abs(p.x)*46.)*.35;
  outColor = vec4((hue*(.4+facet*.65)+IVORY*(bevel*.65+mid))*vColor,1.-smoothstep(.91,1.,shape));
  return;
}
