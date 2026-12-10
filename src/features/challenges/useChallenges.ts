import {useQuery} from '@tanstack/react-query'
import type {SupabaseClient} from '@supabase/supabase-js'
import {loadChallenges} from './challengeService'
export function useChallenges(client:SupabaseClient|null,userId:string|null,coupleId:string|null){
 return useQuery({queryKey:['love-challenges',userId,coupleId],enabled:Boolean(client&&userId&&coupleId),queryFn:()=>{if(!client||!coupleId) throw new Error('Active challenge couple required');return loadChallenges(client,coupleId)}})
}
