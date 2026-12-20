// The original response profile remains encoded in the low five bits.
export const PIECE_MARKER=4194304;
export const failureShader=`
const float pieceMarker=4194304.0;
vec2 destructionSiteUV(float parcel){return vec2((mod(parcel,2048.0)+.5)/2048.0,(floor(parcel/2048.0)+.5)/u_site_rows);}
float destructionProfile(float raw){return raw>=pieceMarker?mod(raw-pieceMarker,32.0):raw>=32.0?mod(raw,32.0):raw;}
float destructionPiece(float raw){return floor((raw-pieceMarker)/32.0);}
float pieceRandom(float id,float salt){
 return fract(sin(mod(id,9973.0)*.137+salt*7.179)*4153.19);
}
vec4 pieceData(float id){return texture(u_piece_data,vec2((mod(id,2048.0)+.5)/2048.0,(floor(id/2048.0)+.5)/u_piece_rows));}
vec4 failureData(float parcel){
 vec4 event=texture(u_failure,destructionSiteUV(parcel));
 if(abs(parcel-u_demo_id)<.25){event.x=u_demo_start-.8;event.y=u_demo_start;event.z=u_demo_start+1.7;}
 return event;
}
float fragmentStart(float id,float parcel,float family,vec4 piece){
 if(u_collapse_enabled<.5||parcel<0.0)return -1.0;
 vec4 event=failureData(parcel);
 vec4 geometry=texture(u_collapse_geometry,destructionSiteUV(parcel));
 float random=pieceRandom(id,1.0),stagger=pieceRandom(id,3.0);
 if(piece.w<0.0){
  float start=event.y>=0.0?event.y:event.z;
  return start>=0.0?start+.2+stagger*1.35:-1.0;
 }
 if(piece.z<geometry.z+.65)return -1.0;
 float start=-1.0;
 float moderate=family<.5?.10:family<1.5?.055:.045;
 float extensive=family<.5?.54:family<1.5?.35:.27;
 if(event.x>=0.0&&random<moderate)start=event.x+.35+stagger*1.05;
 if(event.y>=0.0&&random<extensive&&start<0.0)start=event.y+.15+stagger*1.05;
 if(event.z>=0.0&&start<0.0)start=event.z+.05+stagger*.85;
 return start;
}
float fragmentBlend(float start){return start<0.0?0.0:smoothstep(0.0,.14,max(0.0,u_collapse_time-start));}
vec3 fallingFragment(vec3 position,float parcel,float id,vec4 piece,float start){
 vec4 geometry=texture(u_collapse_geometry,destructionSiteUV(parcel));
 float age=max(0.0,u_collapse_time-start);
 float radius=abs(piece.w);
 float angle=pieceRandom(id,4.0)*6.2831853;
 vec2 outward=piece.xy-geometry.xy;
 if(length(outward)>.25)outward=normalize(outward);else outward=vec2(cos(angle),sin(angle));
 float landing=geometry.z+.16+min(radius*.42,.8);
 float height=max(0.0,piece.z-landing),flight=sqrt(2.0*height/9.81);
 float travel=min(age,flight),fall=min(.5*9.81*age*age,height);
 float bounce=age>flight?max(0.0,.18*exp(-(age-flight)*4.0)*sin((age-flight)*15.0)):0.0;
 float velocity=.60+pieceRandom(id,5.0)*1.6;
 vec3 axis=normalize(vec3(-outward.y,outward.x,.20+pieceRandom(id,6.0)*.3));
 float turn=(1.4+pieceRandom(id,7.0)*.8)*smoothstep(0.0,max(.35,flight+.25),age);
 if(piece.w<0.0)turn*=2.0;
 vec3 local=position-piece.xyz;
 vec3 rotated=local*cos(turn)+cross(axis,local)*sin(turn)+axis*dot(axis,local)*(1.0-cos(turn));
 vec3 displacement=rotated-local+vec3(outward*velocity*travel,-fall+bounce);
 if(age>=flight)displacement.z=max(displacement.z,geometry.z+.025-position.z);
 return displacement;
}
`;
