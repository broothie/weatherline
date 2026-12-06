import type { Place } from './index';

export type RadarFrame = { stamp: number; sample: number };

export function hasRadar(p: Pick<Place, 'latitude' | 'longitude'>){
 const {latitude:y,longitude:x}=p;
 const within=(south:number,north:number,west:number,east:number)=>y>=south&&y<=north&&x>=west&&x<=east;
 // Broad source regions, not a claim about local beam coverage.
 return within(24,50,-126,-65)||within(18,23,-161,-154)||within(51,72,-180,-129)||
  within(51,55,170,180)||within(16,21,-69,-63)||within(12,16,143,147);
}
