import type {
  ISeriesPrimitive,
  SeriesAttachedParameter,
  Time,
  IPrimitivePaneView,
  IPrimitivePaneRenderer
} from 'lightweight-charts'

type BandPoint = {
  time: Time
  upper: number
  lower: number
}

type BandFillOptions = {
  fillColor: string
}

class BandFillRenderer implements IPrimitivePaneRenderer {
  private _data: { x: number; upper: number; lower: number }[] = []
  private _options: BandFillOptions

  constructor(
    data: { x: number; upper: number; lower: number }[],
    options: BandFillOptions
  ) {
    this._data = data
    this._options = options
  }

  draw(target: any) {
    target.useBitmapCoordinateSpace((scope: any) => {
      const ctx = scope.context
      if (this._data.length < 2) return

      const hr = scope.horizontalPixelRatio
      const vr = scope.verticalPixelRatio

      ctx.beginPath()
      ctx.moveTo(this._data[0].x * hr, this._data[0].upper * vr)

      for (let i = 1; i < this._data.length; i++) {
        ctx.lineTo(this._data[i].x * hr, this._data[i].upper * vr)
      }

      for (let i = this._data.length - 1; i >= 0; i--) {
        ctx.lineTo(this._data[i].x * hr, this._data[i].lower * vr)
      }

      ctx.closePath()
      ctx.fillStyle = this._options.fillColor
      ctx.fill()
    })
  }
}

class BandFillPaneView implements IPrimitivePaneView {
  private _source: BandFillPrimitive
  private _data: { x: number; upper: number; lower: number }[] = []

  constructor(source: BandFillPrimitive) {
    this._source = source
  }

  update() {
    const series = this._source.series
    const timeScale = this._source.chart?.timeScale()
    if (!series || !timeScale) return

    this._data = this._source.data
      .map(point => {
        const x = timeScale.timeToCoordinate(point.time)
        const upper = series.priceToCoordinate(point.upper)
        const lower = series.priceToCoordinate(point.lower)
        if (x === null || upper === null || lower === null) return null
        return { x, upper, lower }
      })
      .filter((p): p is { x: number; upper: number; lower: number } => p !== null)
  }

  renderer(): IPrimitivePaneRenderer {
    return new BandFillRenderer(this._data, this._source.options)
  }
}

export class BandFillPrimitive implements ISeriesPrimitive<Time> {
  private _paneViews: BandFillPaneView[]
  private _chart: any = null
  private _series: any = null
  public data: BandPoint[] = []
  public options: BandFillOptions

  constructor(options: BandFillOptions) {
    this.options = options
    this._paneViews = [new BandFillPaneView(this)]
  }

  attached(param: SeriesAttachedParameter<Time>) {
    this._chart = param.chart
    this._series = param.series
  }

  detached() {
    this._chart = null
    this._series = null
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this._paneViews
  }

  updateAllViews() {
    this._paneViews.forEach(pv => pv.update())
  }

  setData(data: BandPoint[]) {
    this.data = data
    this.updateAllViews()
  }

  get chart() {
    return this._chart
  }

  get series() {
    return this._series
  }
}