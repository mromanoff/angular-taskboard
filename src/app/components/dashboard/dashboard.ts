import { Component, computed, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  ChartConfiguration,
  ChartData,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PieController,
  PointElement,
  Tooltip,
} from 'chart.js';
import { TaskService } from '../../services/task.service';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-dashboard',
  imports: [MatCardModule, MatIconModule, BaseChartDirective],
  // Provided here rather than in app.config so Chart.js stays in this lazy chunk
  providers: [
    provideCharts({
      registerables: [
        ArcElement,
        BarController,
        BarElement,
        CategoryScale,
        Filler,
        Legend,
        LinearScale,
        LineController,
        LineElement,
        PieController,
        PointElement,
        Tooltip,
      ],
    }),
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private taskService = inject(TaskService);
  private themeService = inject(ThemeService);

  // Chart.js draws on a canvas, so it can't pick these up from CSS
  private readonly chartColors = computed(() =>
    this.themeService.theme() === 'dark'
      ? { text: '#e0e0e0', grid: 'rgba(255, 255, 255, 0.12)' }
      : { text: '#424242', grid: 'rgba(0, 0, 0, 0.1)' },
  );

  // Statistics
  readonly stats = this.taskService.taskStats;
  readonly completionRate = computed(() => {
    const total = this.stats().total;
    if (total === 0) return 0;
    return Math.round((this.stats().done / total) * 100);
  });

  // Pie Chart - Task Status Distribution
  public readonly pieChartType = 'pie' as const;
  public pieChartData = computed<ChartData<'pie'>>(() => {
    const stats = this.stats();
    return {
      labels: ['To Do', 'In Progress', 'Done'],
      datasets: [
        {
          data: [stats.todo, stats.inProgress, stats.done],
          backgroundColor: ['#3B82F6', '#F59E0B', '#10B981'],
          hoverBackgroundColor: ['#2563EB', '#D97706', '#059669'],
        },
      ],
    };
  });

  public pieChartOptions = computed<ChartConfiguration<'pie'>['options']>(() => ({
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        labels: { color: this.chartColors().text },
        display: true,
        position: 'bottom',
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const label = context.label || '';
            const value = context.parsed || 0;
            const total = (context.dataset.data as number[]).reduce((a, b) => a + b, 0);
            const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
            return `${label}: ${value} (${percentage}%)`;
          },
        },
      },
    },
  }));

  // Bar Chart - Task Priority Distribution
  public readonly barChartType = 'bar' as const;
  public barChartData = computed<ChartData<'bar'>>(() => {
    const tasks = this.taskService.tasks();
    const highCount = tasks.filter((t) => t.priority === 'high').length;
    const mediumCount = tasks.filter((t) => t.priority === 'medium').length;
    const lowCount = tasks.filter((t) => t.priority === 'low').length;

    return {
      labels: ['High Priority', 'Medium Priority', 'Low Priority'],
      datasets: [
        {
          label: 'Tasks',
          data: [highCount, mediumCount, lowCount],
          backgroundColor: ['#EF4444', '#EC4899', '#3B82F6'],
          hoverBackgroundColor: ['#DC2626', '#DB2777', '#2563EB'],
        },
      ],
    };
  });

  public barChartOptions = computed<ChartConfiguration<'bar'>['options']>(() => ({
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        display: false,
      },
    },
    scales: {
      x: {
        ticks: { color: this.chartColors().text },
        grid: { color: this.chartColors().grid },
      },
      y: {
        beginAtZero: true,
        grid: { color: this.chartColors().grid },
        ticks: {
          color: this.chartColors().text,
          stepSize: 1,
        },
      },
    },
  }));

  // Line Chart - Task Completion Trends (Last 7 Days)
  public readonly lineChartType = 'line' as const;
  public lineChartData = computed<ChartData<'line'>>(() => {
    const tasks = this.taskService.tasks();
    const last7Days = this.getLast7Days();
    const createdCounts = new Array(7).fill(0);
    const completedCounts = new Array(7).fill(0);

    tasks.forEach((task) => {
      // Count tasks created in the last 7 days
      const createdDate = new Date(task.createdAt);
      const createdDayIndex = last7Days.findIndex((date) => this.isSameDay(date, createdDate));
      if (createdDayIndex !== -1) {
        createdCounts[createdDayIndex]++;
      }

      if (task.completedAt) {
        const completedDate = new Date(task.completedAt);
        const completedDayIndex = last7Days.findIndex((date) =>
          this.isSameDay(date, completedDate),
        );
        if (completedDayIndex !== -1) {
          completedCounts[completedDayIndex]++;
        }
      }
    });

    return {
      labels: last7Days.map((date) => this.formatDate(date)),
      datasets: [
        {
          label: 'Tasks Created',
          data: createdCounts,
          borderColor: '#3B82F6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          fill: true,
          tension: 0.4,
        },
        {
          label: 'Tasks Completed',
          data: completedCounts,
          borderColor: '#10B981',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          fill: true,
          tension: 0.4,
        },
      ],
    };
  });

  public lineChartOptions = computed<ChartConfiguration<'line'>['options']>(() => ({
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        labels: { color: this.chartColors().text },
        display: true,
        position: 'bottom',
      },
    },
    scales: {
      x: {
        ticks: { color: this.chartColors().text },
        grid: { color: this.chartColors().grid },
      },
      y: {
        beginAtZero: true,
        grid: { color: this.chartColors().grid },
        ticks: {
          color: this.chartColors().text,
          stepSize: 1,
        },
      },
    },
  }));

  private getLast7Days(): Date[] {
    const dates: Date[] = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      dates.push(date);
    }
    return dates;
  }

  private isSameDay(date1: Date, date2: Date): boolean {
    return (
      date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate()
    );
  }

  private formatDate(date: Date): string {
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }
}
