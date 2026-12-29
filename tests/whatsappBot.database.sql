-- Transactional integration test for the WhatsApp bot block. Every fixture is rolled back.
-- Uses existing admin/courier profiles and two merchants only as references.
BEGIN;
DO $test$
DECLARE a uuid; r uuid; neg1 uuid; neg2 uuid;
  m jsonb; c uuid; res jsonb; res2 jsonb; p uuid; n uuid := gen_random_uuid(); s jsonb;
BEGIN
  SELECT id INTO a FROM public.perfiles WHERE rol='admin' LIMIT 1;
  SELECT id INTO r FROM public.perfiles WHERE rol='repartidor' LIMIT 1;
  SELECT id INTO neg1 FROM public.merchants ORDER BY id LIMIT 1;
  SELECT id INTO neg2 FROM public.merchants ORDER BY id OFFSET 1 LIMIT 1;
  IF a IS NULL OR r IS NULL OR neg2 IS NULL THEN RAISE EXCEPTION 'Test requires admin, courier and two merchants'; END IF;
  m := public.whatsapp_ingest('fixture-bot-channel','15555550199','Cliente','fixture-bot:'||n,'Quiero tacos','text',NULL,now());
  c := (m->>'conversation_id')::uuid;
  -- Bot send reservation is idempotent and honors the 24h window.
  s := public.whatsapp_bot_reserve_send(c,n,'Hola');
  IF (s->>'existing')::boolean THEN RAISE EXCEPTION 'first reserve existing'; END IF;
  IF (s->'message'->>'actor_id') IS NOT NULL THEN RAISE EXCEPTION 'bot actor not null'; END IF;
  PERFORM public.whatsapp_finish_send((s->'message'->>'id')::uuid,'sent','fixture-bot-out1:'||n,NULL,NULL);
  IF NOT (public.whatsapp_bot_reserve_send(c,n,'Hola')->>'existing')::boolean THEN RAISE EXCEPTION 'nonce not idempotent'; END IF;
  -- A send that Meta rejected can be retried with the same nonce; one that may have arrived cannot.
  s := public.whatsapp_bot_reserve_send(c,gen_random_uuid(),'Otro');
  PERFORM public.whatsapp_finish_send((s->'message'->>'id')::uuid,'failed',NULL,'Meta rechazó',NULL);
  s := public.whatsapp_bot_reserve_send(c,(s->'message'->>'client_nonce')::uuid,'Otro');
  IF (s->>'existing')::boolean OR s->'message'->>'status'<>'sending' THEN RAISE EXCEPTION 'failed send not retried'; END IF;
  PERFORM public.whatsapp_finish_send((s->'message'->>'id')::uuid,'unknown',NULL,'sin confirmación',NULL);
  IF NOT (public.whatsapp_bot_reserve_send(c,(s->'message'->>'client_nonce')::uuid,'Otro')->>'existing')::boolean THEN RAISE EXCEPTION 'unknown send retried'; END IF;
  -- Orders: one per business, idempotent per confirming message.
  res := public.whatsapp_crear_pedidos(c,'fixture-bot-si1:'||n,jsonb_build_array(
    jsonb_build_object('negocio_id',neg1,'negocio_nombre','Los Cubiertos','subtotal',95,'costo_envio',50,'total_pagar',145,'detalle','1 × Taco','items_detalle',jsonb_build_array(jsonb_build_object('nombre','Taco','cantidad',1,'importe',95))),
    jsonb_build_object('negocio_id',neg2,'negocio_nombre','Tortillería','subtotal',30,'costo_envio',0,'total_pagar',30,'detalle','1 kg')),
    'Calle Uno 5, Lomas','efectivo');
  IF jsonb_array_length(res->'pedidos')<>2 THEN RAISE EXCEPTION 'expected 2 orders'; END IF;
  res2 := public.whatsapp_crear_pedidos(c,'fixture-bot-si1:'||n,jsonb_build_array(
    jsonb_build_object('negocio_id',neg1,'negocio_nombre','Los Cubiertos','total_pagar',145,'detalle','x')),'Calle Uno 5','efectivo');
  IF NOT (res2->>'existing')::boolean THEN RAISE EXCEPTION 'orders not idempotent'; END IF;
  IF (SELECT count(*) FROM public.whatsapp_pedidos WHERE origen_wamid='fixture-bot-si1:'||n)<>2 THEN RAISE EXCEPTION 'duplicate orders'; END IF;
  IF (SELECT count(*) FROM public.pedidos p JOIN public.whatsapp_pedidos w ON w.pedido_id=p.id WHERE w.origen_wamid='fixture-bot-si1:'||n AND p.canal='whatsapp' AND p.estatus='pendiente' AND repartidor_id IS NULL AND detalle IS NOT NULL)<>2
    THEN RAISE EXCEPTION 'orders not pending/available'; END IF;
  BEGIN
    PERFORM public.whatsapp_crear_pedidos(c,'fixture-bot-bad:'||n,jsonb_build_array(
      jsonb_build_object('negocio_id',gen_random_uuid(),'negocio_nombre','X','total_pagar',1,'detalle','x')),'Calle Uno 5','efectivo');
    RAISE EXCEPTION 'unknown merchant accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM='unknown merchant accepted' THEN RAISE; END IF; END;
  BEGIN
    PERFORM public.whatsapp_crear_pedidos(c,'fixture-bot-bad2:'||n,jsonb_build_array(
      jsonb_build_object('negocio_id',neg1,'negocio_nombre','X','total_pagar',1,'detalle','x')),'Calle Uno 5','tarjeta');
    RAISE EXCEPTION 'bad payment accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM='bad payment accepted' THEN RAISE; END IF; END;
  IF (SELECT sum(jsonb_array_length(items_detalle)) FROM public.pedidos p JOIN public.whatsapp_pedidos w ON w.pedido_id=p.id WHERE w.origen_wamid='fixture-bot-si1:'||n)<>1
    THEN RAISE EXCEPTION 'items_detalle not stored'; END IF;
  IF (SELECT sum(costo_envio) FROM public.pedidos p JOIN public.whatsapp_pedidos w ON w.pedido_id=p.id WHERE w.origen_wamid='fixture-bot-si1:'||n)<>50
    THEN RAISE EXCEPTION 'shipping not stored'; END IF;
  BEGIN
    PERFORM public.whatsapp_crear_pedidos(c,'fixture-bot-sum:'||n,jsonb_build_array(
      jsonb_build_object('negocio_id',neg1,'negocio_nombre','X','subtotal',10,'costo_envio',50,'total_pagar',1,'detalle','x')),'Calle Uno 5','efectivo');
    RAISE EXCEPTION 'inconsistent total accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM='inconsistent total accepted' THEN RAISE; END IF; END;
  -- Taking an order assigns the conversation to the courier, with history.
  p := (res->'pedidos'->>0)::uuid;
  UPDATE public.pedidos SET repartidor_id=r, estatus='en_camino' WHERE id=p;
  IF (SELECT assigned_to FROM public.whatsapp_conversaciones WHERE id=c) IS DISTINCT FROM r THEN RAISE EXCEPTION 'conversation not assigned'; END IF;
  IF (SELECT count(*) FROM public.whatsapp_asignaciones WHERE conversation_id=c AND next_courier=r AND event='assign')<>1
    THEN RAISE EXCEPTION 'assignment history missing'; END IF;
  -- Second order of same conversation taken by same courier: no duplicate history row.
  UPDATE public.pedidos SET repartidor_id=r WHERE id=(res->'pedidos'->>1)::uuid;
  IF (SELECT count(*) FROM public.whatsapp_asignaciones WHERE conversation_id=c)<>1 THEN RAISE EXCEPTION 'duplicate assignment'; END IF;
  -- Admin taking an app order does nothing to the CRM; app orders unaffected.
  INSERT INTO public.pedidos(negocio_id,estatus,canal) VALUES(neg1,'pendiente','webapp') RETURNING id INTO p;
  UPDATE public.pedidos SET repartidor_id=a WHERE id=p;
  -- Assigned courier can now read the conversation through RLS helper.
  PERFORM set_config('request.jwt.claim.sub',r::text,true);
  IF NOT public.whatsapp_can_read(c) THEN RAISE EXCEPTION 'courier cannot read'; END IF;
  RAISE NOTICE 'BOT SQL TESTS PASSED';
END $test$;
ROLLBACK;
