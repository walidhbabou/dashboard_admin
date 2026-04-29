import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AdminApiService } from '../../admin-api.service';
import { Statistics } from './statistics';

describe('Statistics', () => {
  let component: Statistics;
  let fixture: ComponentFixture<Statistics>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Statistics],
      providers: [
        {
          provide: AdminApiService,
          useValue: {
            getUsers: () =>
              of([
                {
                  id: 1,
                  username: 'alice',
                  email: 'alice@example.com',
                  fullName: 'Alice Demo',
                  phone: null,
                  enabled: true,
                  roles: [],
                },
                {
                  id: 2,
                  username: 'bob',
                  email: 'bob@example.com',
                  fullName: 'Bob Demo',
                  phone: null,
                  enabled: false,
                  roles: [],
                },
              ]),
            getReviews: () =>
              of([
                {
                  id: 1,
                  userId: 1,
                  placeId: 11,
                  comment: 'Great',
                  rating: 4.5,
                  createdAt: '2026-04-20T10:00:00',
                  updatedAt: '2026-04-20T10:00:00',
                },
              ]),
            getHistory: () =>
              of([
                {
                  id: 1,
                  userId: 1,
                  placeId: 11,
                  action: 'SEARCH',
                  visitedAt: '2026-04-20T09:00:00',
                },
                {
                  id: 2,
                  userId: 2,
                  placeId: 12,
                  action: 'VISIT',
                  visitedAt: '2026-04-13T09:30:00',
                },
                {
                  id: 3,
                  userId: 1,
                  placeId: 13,
                  action: 'SEARCH',
                  visitedAt: '2026-03-23T10:15:00',
                },
              ]),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Statistics);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should build the dynamic line and donut charts from backend data', () => {
    expect(component.lineChart.title).toBe('Activity momentum');
    expect(component.lineChart.summary).toBe('3 events tracked');
    expect(component.lineChart.actualPath).not.toBe('');

    expect(component.donutChart.title).toBe('Channel Mix');
    expect(component.donutChart.centerLabel).toBe('Search');
    expect(component.donutChart.centerValue).toBe('67%');
    expect(component.donutChart.legend[0].label).toBe('Search');
  });
});
