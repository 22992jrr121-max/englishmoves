ALTER TABLE public.notes ADD COLUMN block text NOT NULL DEFAULT 'daily' CHECK (block IN ('daily','general','work'));
ALTER TABLE public.chat_messages ADD COLUMN block text NOT NULL DEFAULT 'daily' CHECK (block IN ('daily','general','work'));

UPDATE public.notes n SET block = u.block
FROM public.units u
WHERE n.unit_id = u.id AND u.block IN ('daily','general','work');

UPDATE public.learned_items li SET block = u.block
FROM public.units u
WHERE li.block = 'notes' AND li.unit_id = u.id AND u.block IN ('daily','general','work');

UPDATE public.learned_items SET block = 'daily' WHERE block NOT IN ('daily','general','work');

CREATE INDEX IF NOT EXISTS notes_user_block_idx ON public.notes (user_id, block);
CREATE INDEX IF NOT EXISTS chat_messages_user_block_idx ON public.chat_messages (user_id, block, created_at);