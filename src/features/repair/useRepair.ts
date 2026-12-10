import {useQuery}from '@tanstack/react-query'
import type {SupabaseClient}from '@supabase/supabase-js'
import {loadRepairPrograms,loadRepairSessions}from './repairService'
export function useRepair(client:SupabaseClient|null,userId:string|null,coupleId:string|null){return useQuery({queryKey:['love-repair',userId,coupleId],enabled:Boolean(client&&userId&&coupleId),queryFn:async()=>{if(!client||!coupleId)throw new Error('Active repair couple required');const sessions=await loadRepairSessions(client,coupleId);const programs=await loadRepairPrograms(client,coupleId);return {...sessions,...programs}}})}
