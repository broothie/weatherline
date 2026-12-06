import test from 'node:test';
import assert from 'node:assert/strict';
import {BEND,catalogFrames,condition,currentPlace,frameTime,hasRadar,hourlyStart,radarTiles,type Forecast} from '../src/data';

test('NOAA catalog uses observed times, deduplicates close frames and bounds replay',()=>{
 const start=Date.parse('2026-12-04T00:00:00Z');
 const f=catalogFrames([
  {idp_validtime:start+9*60_000,idp_validendtime:start+9*60_000},
  {idp_validtime:start+4*60_000,idp_validendtime:start+9*60_000},
  {idp_validtime:start+30_000,idp_validendtime:start+4*60_000},
  {idp_validtime:start,idp_validendtime:start+4*60_000},
  {idp_validtime:start-99*60_000,idp_validendtime:start-98*60_000},
  {idp_validtime:null,idp_validendtime:null},
 ]);
 assert.deepEqual(f.map(x=>x.stamp),[start+30_000,start+4*60_000,start+9*60_000]);
 assert.equal(f[1].sample,start+390_000);
 assert.match(radarTiles(f[1]),/exportImage\?bbox=\{bbox-epsg-3857\}.*format=png32/);
 assert.match(frameTime(f[2].stamp,'America/Los_Angeles'),/4:09 PM/);
});
test('radar includes Bend, Hawaii and Alaska but not Tokyo',()=>{
 assert.equal(hasRadar(BEND),true);
 assert.equal(hasRadar(currentPlace(20.88,-156.45)),true);
 assert.equal(hasRadar(currentPlace(61.22,-149.9)),true);
 assert.equal(hasRadar(currentPlace(35.68,139.76)),false);
});
test('location is represented independently of city search',()=>{
 assert.deepEqual(currentPlace(20.88,-156.45),{id:-1,name:'Current location',latitude:20.88,longitude:-156.45});
});
test('hourly forecast begins at the local reporting hour',()=>{
 const data={current:{time:'2026-12-04T10:15'},hourly:{time:['2026-12-04T09:00','2026-12-04T10:00','2026-12-04T11:00']}} as Forecast;
 assert.equal(hourlyStart(data),1);
 assert.equal(condition(85)[0],'Snow');
 assert.equal(condition(95)[0],'Thunderstorms');
});
