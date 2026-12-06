import { forecastPath, forecastSchema, type Forecast, type Place, type Units, type RadarFrame } from '@weatherline/weather';
export { hasRadar } from '@weatherline/weather';
export type { Forecast, Place, Units, RadarFrame } from '@weatherline/weather';
export const BEND:Place = {id:5713587,name:'Bend',admin1:'Oregon',country:'United States',country_code:'US',latitude:44.0582,longitude:-121.3153,timezone:'America/Los_Angeles'};
async function json<T>(url:string,signal?:AbortSignal):Promise<T>{
 const result=await fetch(url,{signal}); if(!result.ok) throw new Error('Request failed ('+result.status+')'); return result.json();
}
export async function searchPlaces(name:string,signal?:AbortSignal){
 const p=await json<{results?:Place[]}>('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name,count:'6',language:'en',format:'json'}),signal);
 return p.results??[];
}
export async function getForecast(place: Place, units: Units, signal?: AbortSignal) {
 const origin = process.env.EXPO_PUBLIC_API_ORIGIN ?? (__DEV__ ? 'http://localhost:8787' : '');
 const path = forecastPath(place, units);
 const data = await json<unknown>(origin.replace(/\/$/, '') + path, signal);
 return forecastSchema.parse(data);
}
export const BASEMAP='https://tiles.openfreemap.org/styles/positron';
export const RADAR_BASE='https://mapservices.weather.noaa.gov/eventdriven/rest/services/radar/radar_base_reflectivity_time/ImageServer';
export const RADAR_CREDIT='Radar: NOAA / National Weather Service';
type CatalogRow={idp_validtime:number|null;idp_validendtime:number|null};
type RadarCatalog={features?:{attributes:CatalogRow}[];error?:unknown};

export function catalogFrames(rows:CatalogRow[]):RadarFrame[]{
 const unique=new Map<number,RadarFrame>();
 for(const {idp_validtime:start,idp_validendtime:end} of rows){
  if(start===null||end===null||!Number.isFinite(start)||!Number.isFinite(end)||end<start)continue;
  const sample=end>start?Math.floor(start+(end-start)/2):start;
  if(!unique.has(start))unique.set(start,{stamp:start,sample});
 }
 const sorted=[...unique.values()].sort((a,b)=>a.stamp-b.stamp);
 const frames:RadarFrame[]=[];
 for(const frame of sorted){
  const last=frames.at(-1);
  if(last&&frame.stamp-last.stamp<90_000)frames[frames.length-1]=frame;
  else frames.push(frame);
 }
 const latest=frames.at(-1);
 return latest?frames.filter(f=>latest.stamp-f.stamp<=65*60_000).slice(-13):[];
}
export async function getRadarFrames(p:Place,signal?:AbortSignal){
 const params=new URLSearchParams({where:'1=1',geometry:`${p.longitude},${p.latitude}`,geometryType:'esriGeometryPoint',
  inSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'idp_validtime,idp_validendtime',returnGeometry:'false',
  orderByFields:'idp_validtime DESC',resultRecordCount:'50',f:'json'});
 const data=await json<RadarCatalog>(RADAR_BASE+'/query?'+params,signal);
 if(data.error||!data.features)throw new Error('Radar catalog unavailable');
 const frames=catalogFrames(data.features.map(f=>f.attributes));
 if(!frames.length)throw new Error('No recent radar frames for this area');
 return frames;
}
export function radarTiles(frame:RadarFrame){
 return RADAR_BASE+'/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&time='+frame.sample+'&f=image';
}
export function currentPlace(latitude:number,longitude:number):Place{
 return {id:-1,name:'Current location',latitude,longitude};
}
export function frameTime(frame:number,tz?:string){
 return new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZoneName:'short',timeZone:tz||'UTC'}).format(frame);
}
export function hourlyStart(data:Forecast){
 const hour=data.current.time.slice(0,13);
 const found=data.hourly.time.findIndex(t=>t.slice(0,13)>=hour);
 return found<0?0:found;
}
export function condition(code:number):[string,string]{
 if(code===0)return ['Clear','☀'];
 if(code===1||code===2)return ['Partly cloudy','⛅'];
 if(code===3)return ['Overcast','☁'];
 if(code===45||code===48)return ['Fog','≋'];
 if([71,73,75,77,85,86].includes(code))return ['Snow','❄'];
 if(code>=95)return ['Thunderstorms','⚡'];
 if([56,57,66,67].includes(code))return ['Freezing rain','◈'];
 if(code>=51)return ['Rain','☂'];
 return ['Unknown','—'];
}
