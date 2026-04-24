import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  effect,
  ViewEncapsulation
} from '@angular/core';
import {
  BubbleDataPoint,
  Chart,
  ChartData,
  ChartOptions,
  ChartTypeRegistry,
  Point,
  TooltipItem,
  TooltipModel
} from 'chart.js';
import { ApiService } from '../api-service';
import { ChartDataSet, Measurement } from '../types';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-chart-dms-ep',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chart-dms-ep.html',
  styleUrl: './chart-dms-ep.css',
  encapsulation: ViewEncapsulation.None
})
export class ChartDMSEP implements AfterViewInit, OnDestroy {

  @ViewChild('canvas', { static: true })
  canvas!: ElementRef<HTMLCanvasElement>;

  private chart?: Chart<'line'>;

  // =====================================
  // UI state (Angular 17 – signals friendly)
  // =====================================
  showLimits = false;
  stepChart = false;

  // =====================================
  // Data model
  // =====================================  
  selectedChart?: ChartDataSet;
  data: ChartData<'line'> = {
    labels: [],
    datasets: []
  };

  // ===============================
  // Options pro Chart.js
  // ===============================
  options: ChartOptions<'line'> = {
    hover: {
      mode: 'nearest',
      intersect: false
    },
    responsive: true,
    plugins: {
      title: {
        display: true,
        text: 'Graf přestavení'
      },      
      legend: {
        display: false
      },
      tooltip: {
        enabled: false,
        mode: 'nearest',
        intersect: false,
        position: 'nearest',
        filter: (tooltipItem) => this.filterTooltipChartDMS_EP(tooltipItem),
        external: (context) => this.customTooltipChartDMS_EP(context) //předání kontextu pro použití v custom tooltipu
      },
    },    
    scales: {
      x: {
        display: true,
        stacked: true,
        title: {
          display: true,
          text: 't [s]'
        },
        ticks: {
          maxTicksLimit: 12,
          maxRotation: 0,
          callback: (value, index) =>
            index % 2 === 0 ? Number(value).toFixed(0) : ''
        }
      },
      y: {
        display: true,
        title: {
          display: true,
          text: 'P [W]'
        }
      }
    }
  };

  get charts(): ChartDataSet[] | null {
    return this.apiService.charts();
  }

  // ===============================
  // Přemapování dat do Chart.js
  // ===============================
  //funkce pro nalezeni indexu vybraneho radku z tabulky seznamu 
  private findSelectedIndex(): number {
    return 0; //TODO: implementovat podle toho, jak bude vypadat tabulka s výběrem grafu
    /*try {
        var sel = PF('wChartImputsTable').selection[0];
        
        //prohledame seznam datasetu a najdeme index toho ktery ma label stejny jako sel
        for (var i = 0; i < window.myLine.config.data.datasets.length; i++) {            
            if (window.myLine.config.data.datasets[i].label === sel) {
                return i;
            }
        }
                
        return -1;
        
    } catch(err) {
        console.log("findSelectedIndex() - " + err.message);                 
        return -1;
    } */   
};

  
// filtruje tooltip tak, aby se zobrazil pouze pro vybraný dataset
private filterTooltipChartDMS_EP = (tooltipItem: TooltipItem<'line'>): boolean => {
    const selectedIndex = this.findSelectedIndex();
    if (selectedIndex < 0) {
      return false;
    }

    return tooltipItem.datasetIndex === selectedIndex;    
  };

  //funkce pro zobrazení vlastního tooltipu, který zobrazuje pouze hodnoty bez názvů a je stylizovaný pomocí CSS  
  private customTooltipChartDMS_EP = (context: {
    chart: Chart<keyof ChartTypeRegistry, (number | Point | [number, number] | BubbleDataPoint | null)[], unknown>;
    tooltip: TooltipModel<"line">;    
    }): void => {

    const { chart, tooltip } = context;

    // 1️⃣ Tooltip element
    let tooltipEl = document.getElementById('chartjs-tooltip') as HTMLDivElement | null;

    if (!tooltipEl) {
      tooltipEl = document.createElement('div');
      tooltipEl.id = 'chartjs-tooltip';
      tooltipEl.innerHTML = `<table class="tableTooltip"></table>`;
      tooltipEl.style.position = 'absolute';
      tooltipEl.style.pointerEvents = 'none';
      this.chart?.canvas.parentElement?.appendChild(tooltipEl);
    }

    // 2️⃣ Skrýt tooltip
    if (tooltip.opacity === 0) {
      tooltipEl.style.opacity = '0';
      return;
    }

    // 3️⃣ Data tooltipu
    const dataPoints = tooltip.dataPoints;
    if (!dataPoints || dataPoints.length === 0) {
      return;
    }

    let innerHtml = '<tbody>';

    dataPoints.forEach(point => {
      const t = Number(chart.data.labels?.[point.dataIndex]).toFixed(2);
      const p = Number(point.parsed.y).toFixed(2);

      innerHtml += `
        <tr>
          <td class="tooltipName">P [W]:</td>
          <td class="tooltipValue">${p}</td>
        </tr>
        <tr>
          <td class="tooltipName">t [s]:</td>
          <td class="tooltipValue">${t}</td>
        </tr>
      `;
    });

    innerHtml += '</tbody>';

    const table = tooltipEl.querySelector('table');
    if (table) {
      table.innerHTML = innerHtml;
    }

    // 4️⃣ Pozice tooltipu
    const canvasRect = chart.canvas.getBoundingClientRect();

    tooltipEl.style.opacity = '1';
    tooltipEl.style.left =
      canvasRect.left + window.scrollX + tooltip.caretX + 'px';
    tooltipEl.style.top =
      canvasRect.top + window.scrollY + tooltip.caretY + 'px';

    // 5️⃣ Styl fontu (Chart.js 3+)
    tooltipEl.style.fontFamily =
      (tooltip.options.bodyFont as any).family ?? 'Arial';
    tooltipEl.style.fontSize =
      (tooltip.options.bodyFont as any).size + 'px';
    tooltipEl.style.padding =
      (tooltip.options.padding as any) + 'px';
  };

  private updateChart(charts: ChartDataSet[]): void {
    
    //const maxPoints = Math.max(...charts.map(c => c.data.length));
    //this.data.labels = Array.from({ length: maxPoints }, (_, i) => `${i + 1}`);    
    if (charts.length > 0 && charts[0].labels) {
      this.data.labels = charts[0].labels!.map(label => label.toString());
    }

    this.data.datasets = charts.map((ds) => ({
      label: ds.label,
      data: ds.data,
      borderColor: ds.borderColor,
      backgroundColor: ds.backgroundColor,
      tension: 0.4
    }));

    this.chart!.update();
  }

  constructor(private readonly apiService: ApiService) {

    //reaktivni napojeni na zmenu dat pro graf
    effect(() => {
      if (Array.isArray(this.apiService.charts())) {
        const charts: ChartDataSet[] | null = this.apiService.charts();
        if (!charts || !this.chart) {
          return;
        }
        this.updateChart(charts);
      }      
    });

  }

  
  // ===============================
  // Lifecycle
  // ===============================
  ngAfterViewInit(): void {
    this.chart = new Chart(this.canvas.nativeElement, {
      type: 'line',
      data: this.data,
      options: this.options
    });
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }  

  // =====================================
  // UI actions
  // =====================================
  selectChart(ch: ChartDataSet): void {
    this.selectedChart = ch;

    /*this.data.labels = ch.datasets.map(p => p.x.toString());
    this.data.datasets = [
      {
        label: 'P',
        data: ch.data.map(p => p.y),
        borderColor: 'red',
        tension: this.stepChart ? 0 : 0.4
      }
    ];*/

    this.chart?.update();
  }
}