import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
export const items=['hat','rug','toy','forest','beach'] as const
export const actions=['feed','wash','play','rest','garden'] as const
export const price=[8,12,10,16,20] as const
export const stateSchema=z.object({revision:z.number().int().nonnegative(),stats:z.array(z.number().int().min(0).max(100)).length(4),stars:z.number().int().nonnegative(),items:z.array(z.enum(items)),hat:z.boolean(),rug:z.boolean(),flowers:z.number().int().nonnegative(),trips:z.number().int().nonnegative(),place:z.enum(['home','forest','beach']),mine:z.number().int().min(0).max(31),partner:z.number().int().min(0).max(31),paused:z.boolean()})
export function usePetLife(client:SupabaseClient,userId:string,coupleId:string,enabled:boolean){return useQuery({queryKey:['pet-life-v1',userId,coupleId],enabled,queryFn:async()=>{const {data,error}=await client.rpc('get_pet_life',{p_couple_id:coupleId});if(error)throw error;return stateSchema.parse(data)},refetchInterval:5000,refetchIntervalInBackground:false,refetchOnWindowFocus:true,retry:false,gcTime:0})}
