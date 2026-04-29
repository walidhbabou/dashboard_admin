import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AdminApiService } from '../../admin-api.service';
import { Reviews } from './reviews';

describe('Reviews', () => {
  let component: Reviews;
  let fixture: ComponentFixture<Reviews>;

  beforeEach(async () => {
    const adminApiServiceMock = {
      getReviews: () => of([]),
      updateReview: () => of(null),
      deleteReview: () => of(void 0),
    };

    await TestBed.configureTestingModule({
      imports: [Reviews],
      providers: [{ provide: AdminApiService, useValue: adminApiServiceMock }],
    })
    .compileComponents();

    fixture = TestBed.createComponent(Reviews);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
