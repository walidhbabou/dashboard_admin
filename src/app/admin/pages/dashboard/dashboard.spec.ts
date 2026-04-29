import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AdminApiService } from '../../admin-api.service';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;

  beforeEach(async () => {
    const adminApiServiceMock = {
      getUsers: () => of([]),
      getReviews: () => of([]),
      getHistory: () => of([]),
    };

    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [{ provide: AdminApiService, useValue: adminApiServiceMock }],
    })
    .compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
