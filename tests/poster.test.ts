import { describe, expect, it } from 'vitest'
import { buildUtmUrl, escapeXml, isHexColor, isHttpUrl, validatePosterInput, type PosterInput } from '../utils/poster'

describe('buildUtmUrl UTM 拼接', () => {
  it('把三个 UTM 参数拼到 URL 上', () => {
    const url = buildUtmUrl('https://example.com/sale', { source: 'wechat', medium: 'poster', campaign: 'summer' })
    expect(url).toContain('utm_source=wechat')
    expect(url).toContain('utm_medium=poster')
    expect(url).toContain('utm_campaign=summer')
  })

  it('空参数不写入，已有查询串保留', () => {
    const url = buildUtmUrl('https://example.com/sale?id=1', { source: 'wechat', medium: '', campaign: undefined })
    expect(url).toContain('id=1')
    expect(url).toContain('utm_source=wechat')
    expect(url).not.toContain('utm_medium')
    expect(url).not.toContain('utm_campaign')
  })

  it('同名参数覆盖旧值，特殊字符自动编码', () => {
    const url = buildUtmUrl('https://example.com/?utm_source=old', { source: '朋友圈' })
    expect(url).not.toContain('old')
    expect(new URL(url).searchParams.get('utm_source')).toBe('朋友圈')
  })
})

describe('escapeXml SVG 文本转义', () => {
  it('转义五个 XML 特殊字符', () => {
    expect(escapeXml(`<a href="x">&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&apos;&lt;/a&gt;')
  })

  it('普通中文原样保留', () => {
    expect(escapeXml('夏日大促 ¥99')).toBe('夏日大促 ¥99')
  })
})

describe('颜色与 URL 校验', () => {
  it('isHexColor 只接受 #RRGGBB', () => {
    expect(isHexColor('#1d4ed8')).toBe(true)
    expect(isHexColor('#FFF')).toBe(false)
    expect(isHexColor('red')).toBe(false)
    expect(isHexColor('#12345g')).toBe(false)
    expect(isHexColor('"><script>')).toBe(false)
  })

  it('isHttpUrl 只接受 http/https', () => {
    expect(isHttpUrl('https://example.com')).toBe(true)
    expect(isHttpUrl('http://example.com/a?b=1')).toBe(true)
    expect(isHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpUrl('ftp://example.com')).toBe(false)
    expect(isHttpUrl('不是网址')).toBe(false)
  })
})

describe('validatePosterInput 整体校验', () => {
  const valid: PosterInput = {
    templateId: 'sale-blue',
    title: '夏日大促',
    subtitle: '全场五折',
    price: '¥99 起',
    bgFrom: '#1d4ed8',
    bgTo: '#7c3aed',
    textColor: '#ffffff',
    channelUrl: 'https://example.com/sale',
    utmSource: 'wechat',
    utmMedium: 'poster',
    utmCampaign: 'summer',
  }

  it('合法输入返回 null', () => {
    expect(validatePosterInput(valid)).toBeNull()
  })

  it('标题为空、过长、模板不存在分别报错', () => {
    expect(validatePosterInput({ ...valid, title: '  ' })).toContain('标题不能为空')
    expect(validatePosterInput({ ...valid, title: '题'.repeat(31) })).toContain('30')
    expect(validatePosterInput({ ...valid, templateId: 'nope' })).toContain('模板不存在')
  })

  it('坏颜色和坏 URL 报错', () => {
    expect(validatePosterInput({ ...valid, bgFrom: 'blue' })).toContain('#RRGGBB')
    expect(validatePosterInput({ ...valid, channelUrl: 'javascript:alert(1)' })).toContain('http')
  })
})
