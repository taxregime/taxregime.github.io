$(document).ready(function () {

    // Toggle label between % and $ based on selection
    $('input[type=radio]').on('change', function () {
        const type = $(this).val();
        const section = $(this).attr('name');
        let addonId = "";

        if (section === "employerPFType") addonId = "#employerPFAddon";
        else if (section === "employeePFType") addonId = "#employeePFAddon";

        if (type === "percentage") {
            $(addonId).text("%");
        } else {
            $(addonId).text("₹");
        }
    });

    // Example calculation listener


    $('#calculateTaxBtn').on('click', function () {
        calculateTaxableIncome();
    });

    function calculateTaxableIncome() {
        const currentPayroll = PayrollData.fromForm();
        currentPayroll.calculateSalary();
        console.log("Monthly Salary Captured:", JSON.stringify(currentPayroll));
        currentPayroll.populateResult();
    }
});

const limits = {
    section80C: 150000,
    medical80D: 50000,
    nps80CCD: 50000,
    homeLoanInt: 200000,
    epfPercentage: 12,
    epfFixed: 1800,
    npsOldRegimePercentage: 10,
    npsNewRegimePercentage: 14,

};

class PayrollData {
    constructor() {
        // Basic Salary Info
        this.monthlySalary = 0;
        this.basicPercentage = 0;
        this.otherIncome = 0;
        this.hraprovided = 0;
        this.calculatedNewRegimeData = {
            "basic": 0,
            "employerPF": 0,
            "employeePF": 0,
            "nps": 0,
            "taxableSalary": 0,
            "yearlySalary": 0,
            "afterDeduction": 0,
            "afterFlexi": 0,
            "standardDeduction": 75000
        }
        this.calculatedOldRegimeData = {
            "basic": 0,
            "employerPF": 0,
            "employeePF": 0,
            "nps": 0,
            "yearlySalary": 0,
            "afterDeduction": 0,
            "afterFlexi": 0,
            "standardDeduction": 50000
        }
        // PF & NPS Settings
        this.employerPF = { type: 'percentage', value: 0 };
        this.employeePF = { type: 'percentage', value: 0 };
        this.nps = 0;

        // Yearly Deductions
        this.deductions = {
            section80C: 0,
            medical80D: 0,
            homeLoanInt: 0,
            npsVoluntary: 0,
            hra: 0
        };

        // Monthly Flexible Components
        this.flexi = {
            foodCoupons: 0,
            carDriver: 0,
            otherReimbursement: 0
        };
    }

    /**
     * Scrapes the current values from the DOM and returns a PayrollData instance
     */
    static fromForm() {
        const data = new PayrollData();

        // Helper to get float values safely
        const getVal = (id) => parseFloat($(`#${id}`).val()) || 0;

        // Basic Info
        data.monthlySalary = getVal('monthlySalary');
        data.basicPercentage = getVal('basicPercentage');
        data.otherIncome = getVal('otherincome');
        data.hraprovided = getVal('hraprovided');

        // Contributions (reading types from radio buttons)
        data.employerPF = {
            type: $('input[name="employerPFType"]:checked').val(),
            value: getVal('employerPFValue')
        };
        data.employeePF = {
            type: $('input[name="employeePFType"]:checked').val(),
            value: getVal('employeePFValue')
        };
        data.nps = getVal('npsAddon');

        data.deductions.section80C = getVal('deduction80C');
        data.deductions.medical80D = getVal('medicalInsurance');
        data.deductions.homeLoanInt = getVal('homeLoan');
        data.deductions.npsVoluntary = getVal('npsYearly');
        data.deductions.hra = getVal('hraYearly');

        data.flexi.foodCoupons = getVal('foodcoupon');
        data.flexi.carDriver = getVal('cardriver');
        data.flexi.otherReimbursement = getVal('anyOtherReimbursement');

        return data;
    }

    calculateTotalDeductions() {
        const capped80C = Math.min(this.deductions.section80C, limits.section80C);
        const cappedMedical = Math.min(this.deductions.medical80D, limits.medical80D);
        const cappedNPS = Math.min(this.deductions.npsVoluntary, limits.nps80CCD);
        const cappedHomeLoan = Math.min(this.deductions.homeLoanInt, limits.homeLoanInt);
        const hra = this.calculateExemptHRA();
        return capped80C + cappedMedical + cappedNPS + cappedHomeLoan + hra;
    }

    /**
     * Calculates total Monthly Flexible components converted to Yearly
     */
    calculateYearlyFlexi() {
        const monthlyFlexi =
            this.flexi.foodCoupons +
            this.flexi.carDriver +
            this.flexi.otherReimbursement
            ;
        console.log(monthlyFlexi * 12)
        return (monthlyFlexi * 12);
    }

    calculateSalary() {
        this.calculateNewRegimeSalary();
        this.calculateOldRegimeSalary();
        this.calculateNewRegimeTax();
        this.calculateOldRegimeTax();
    }
    calculateOldRegimeSalary() {
        this.calculatedOldRegimeData.basic = this.monthlySalary * this.basicPercentage / 100;
        if (this.employerPF.type == "percentage") {
            this.calculatedOldRegimeData.employerPF = this.calculatedOldRegimeData.basic * Math.min(this.employerPF.value, limits.epfPercentage) / 100;
            this.calculatedOldRegimeData.employeePF = this.calculatedOldRegimeData.basic * Math.min(this.employeePF.value, limits.epfPercentage) / 100;
        } else {
            this.calculatedOldRegimeData.employerPF = Math.min(this.employerPF.value, limits.epfFixed);
            this.calculatedOldRegimeData.employeePF = Math.min(this.employeePF.value, limits.epfFixed);

        }
        this.calculatedOldRegimeData.nps = this.calculatedOldRegimeData.basic * Math.min(this.nps, limits.npsOldRegimePercentage) / 100;
        this.calculatedOldRegimeData.taxableSalary = this.monthlySalary - this.calculatedOldRegimeData.employerPF - this.calculatedOldRegimeData.nps;
        this.calculatedOldRegimeData.yearlySalary = this.calculatedOldRegimeData.taxableSalary * 12;
        this.calculatedOldRegimeData.afterDeduction = this.calculatedOldRegimeData.yearlySalary - this.calculateTotalDeductions() - this.calculatedOldRegimeData.standardDeduction;
        this.calculatedOldRegimeData.afterFlexi = this.calculatedOldRegimeData.afterDeduction - this.calculateYearlyFlexi();
    }

    calculateNewRegimeSalary() {
        this.calculatedNewRegimeData.basic = this.monthlySalary * this.basicPercentage / 100;
        if (this.employerPF.type == "percentage") {
            this.calculatedNewRegimeData.employerPF = this.calculatedNewRegimeData.basic * Math.min(this.employerPF.value, limits.epfPercentage) / 100;
            this.calculatedNewRegimeData.employeePF = this.calculatedNewRegimeData.basic * Math.min(this.employeePF.value, limits.epfPercentage) / 100;
        } else {
            this.calculatedNewRegimeData.employerPF = Math.min(this.employerPF.value, limits.epfFixed);
            this.calculatedNewRegimeData.employeePF = Math.min(this.employeePF.value, limits.epfFixed);
        }
        this.calculatedNewRegimeData.nps = this.calculatedNewRegimeData.basic * Math.min(this.nps, limits.npsNewRegimePercentage) / 100;
        this.calculatedNewRegimeData.taxableSalary = this.monthlySalary - this.calculatedNewRegimeData.employerPF - this.calculatedNewRegimeData.nps;
        this.calculatedNewRegimeData.yearlySalary = this.calculatedNewRegimeData.taxableSalary * 12;
        this.calculatedNewRegimeData.afterDeduction = this.calculatedNewRegimeData.yearlySalary - this.calculatedNewRegimeData.standardDeduction;
        this.calculatedNewRegimeData.afterFlexi = this.calculatedNewRegimeData.afterDeduction;
    }

    calculateOldRegimeTax() {
        let taxableIncome = this.calculatedOldRegimeData.afterFlexi;
        // Rebate u/s 87A: No tax if taxable income is up to 5L
        if (taxableIncome <= 500000) {
            return 0;
        }

        let tax = 0;
        // Standard Slabs for individuals below 60 years
        if (taxableIncome > 1000000) {
            tax += (taxableIncome - 1000000) * 0.30 + 112500;
        } else if (taxableIncome > 500000) {
            tax += (taxableIncome - 500000) * 0.20 + 12500;
        } else if (taxableIncome > 250000) {
            tax += (taxableIncome - 250000) * 0.05;
        }

        // Add 4% Health & Education Cess
        this.calculatedOldRegimeData.tax = tax * 1.04;
    }

    calculateNewRegimeTax() {
        let taxableIncome = this.calculatedNewRegimeData.afterFlexi;
        // Rebate u/s 87A: No tax if taxable income is up to 12L
        if (taxableIncome <= 1200000) {
            return 0;
        }

        let tax = 0;
        const slabs = [
            { limit: 400000, rate: 0.00 }, // 0 - 4L
            { limit: 800000, rate: 0.05 }, // 4 - 8L
            { limit: 1200000, rate: 0.10 }, // 8 - 12L
            { limit: 1600000, rate: 0.15 }, // 12 - 16L
            { limit: 2000000, rate: 0.20 }, // 16 - 20L
            { limit: 2400000, rate: 0.25 }, // 20 - 24L
            { limit: Infinity, rate: 0.30 } // Above 24L
        ];

        let previousLimit = 0;
        for (let slab of slabs) {
            if (taxableIncome > slab.limit) {
                tax += (slab.limit - previousLimit) * slab.rate;
                previousLimit = slab.limit;
            } else {
                tax += (taxableIncome - previousLimit) * slab.rate;
                break;
            }
        }

        // Add 4% Health & Education Cess
        this.calculatedNewRegimeData.tax = tax * 1.04;
    }

    populateResult() {
        // Helper for Indian Currency Formatting
        const format = (num) => {
            return new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: 'INR',
                maximumFractionDigits: 0
            }).format(num || 0);
        };

        // 1. Extract Regime Objects
        const old = this.calculatedOldRegimeData;
        const nReg = this.calculatedNewRegimeData;

        // 2. Yearly Salary (CTC)
        $('#yearlySalaryOld').text(format(old.yearlySalary));
        $('#yearlySalaryNew').text(format(nReg.yearlySalary));

        // 3. Calculate "Deductions" Row (Sum of 80C, 80D, Home Loan, NPS Vol)
        const totalDeductions = (this.deductions.section80C || 0) +
            (this.deductions.medical80D || 0) +
            (this.deductions.homeLoanInt || 0) +
            (this.deductions.npsVoluntary || 0);
        $('#deductionsOld').text("-" + format(totalDeductions));

        // 4. Calculate "Flexible Components" Row (Sum of Food, Car, HRA)
        // Note: Converting monthly flexi to yearly (except HRA which is yearly)
        const totalFlexi = ((this.flexi.foodCoupons || 0) * 12) +
            ((this.flexi.carDriver || 0) * 12) +
            (this.deductions.hra || 0);
        $('#flexiOld').text("-" + format(totalFlexi));

        // 5. Yearly Taxable Salary (afterFlexi)
        $('#taxableSalaryOld').text(format(old.afterFlexi));
        $('#taxableSalaryNew').text(format(nReg.afterFlexi));

        // 6. Final Tax Payable
        $('#taxOld').text(format(old.tax));
        $('#taxNew').text(format(nReg.tax));

        // 7. Best Regime Recommendation Logic
        const diff = Math.abs(old.tax - nReg.tax);
        const bestRegime = old.tax < nReg.tax ? "Old Regime" : "New Regime";

        if (diff < 1) {
            $('#bestRegimeMsg').text("Both regimes are nearly identical").removeClass('bg-success').addClass('bg-secondary');
        } else {
            $('#bestRegimeMsg').text(`Save ${format(diff)} by choosing ${bestRegime}`)
                .removeClass('bg-secondary').addClass('bg-success');
        }

        // Scroll to results
        $('#resultArea').removeClass('d-none');
        $('html, body').animate({ scrollTop: $("#resultArea").offset().top - 50 }, 500);
    }

    calculateExemptHRA() {
        if (this.deductions.hra <= 0 || this.hraprovided <= 0) return 0;

        // 1. Actual HRA Received
        const part1 = this.hraprovided;

        // 2. Rent Paid minus 10% of Basic
        const tenPercentBasic = this.calculatedOldRegimeData.basic * 0.10;
        const part2 = Math.max(0, this.deductions.hra - tenPercentBasic);

        // 3. 50% of Basic (Metro cities)
        const part3 = this.calculatedOldRegimeData.basic * 0.50;

        // The exemption is the minimum of the three
        return Math.min(part1, part2, part3);
    }
}