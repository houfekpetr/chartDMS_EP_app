import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChartDMSEP } from './chart-dms-ep';

describe('ChartDMSEP', () => {
  let component: ChartDMSEP;
  let fixture: ComponentFixture<ChartDMSEP>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChartDMSEP],
    }).compileComponents();

    fixture = TestBed.createComponent(ChartDMSEP);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
