import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: Request) {
  try {
    console.log('JOIN API HIT')

    const body = await req.json()
    console.log('JOIN BODY', body)

    const code = typeof body.code === 'string' ? body.code : null
    const accessToken =
      typeof body.accessToken === 'string' ? body.accessToken : null

    if (!code) {
      return NextResponse.json({ error: 'code がありません' }, { status: 400 })
    }

    if (!accessToken) {
      return NextResponse.json(
        { error: 'accessToken がありません' },
        { status: 400 }
      )
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    const admin = createClient(supabaseUrl, serviceRoleKey)

    const {
      data: { user },
      error: userError,
    } = await admin.auth.getUser(accessToken)

    console.log('JOIN USER', user?.id, userError)

    if (userError || !user) {
      return NextResponse.json(
        { error: 'ユーザー取得に失敗しました' },
        { status: 401 }
      )
    }

    const { data: group, error: groupError } = await admin
      .from('groups')
      .select('id, name, invite_code')
      .eq('invite_code', code)
      .single()

    console.log('JOIN GROUP', group, groupError)

    if (groupError || !group) {
      return NextResponse.json(
        { error: 'グループが見つかりません' },
        { status: 404 }
      )
    }

    const { data: existing, error: existingError } = await admin
      .from('group_members')
      .select('group_id, user_id')
      .eq('group_id', group.id)
      .eq('user_id', user.id)
      .maybeSingle()

    console.log('JOIN EXISTING', existing, existingError)

    if (existingError) {
      return NextResponse.json(
        { error: existingError.message },
        { status: 500 }
      )
    }

    if (existing) {
      return NextResponse.json({
        ok: true,
        message: 'すでに参加済みです',
        alreadyJoined: true,
        groupId: group.id,
      })
    }

    const { error: insertError } = await admin.from('group_members').insert({
      group_id: group.id,
      user_id: user.id,
      role: 'member',
    })

    console.log('JOIN INSERT', insertError)

    if (insertError) {
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      ok: true,
      message: '参加しました',
      alreadyJoined: false,
      groupId: group.id,
    })
  } catch (error) {
    console.error('JOIN FATAL ERROR', error)

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'unknown error' },
      { status: 500 }
    )
  }
}