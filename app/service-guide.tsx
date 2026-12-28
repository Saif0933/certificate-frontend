import { useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import styles from "./service-guide.module.css";

export function ServiceGuide() {
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <article className={styles.guide} aria-labelledby="service-guide-title">
      <h3 id="service-guide-title">
        Udyam Registration for Service-Based Businesses: Process, Benefits and
        Eligibility
      </h3>
      <p>
        The service sector is one of the fastest-growing parts of India&rsquo;s
        economy. From consultancy firms and digital marketing agencies to IT
        companies, freelancers and professional service providers, millions of
        businesses contribute to India&rsquo;s economic development.
      </p>
      <button
        type="button"
        ref={toggle}
        className={styles.toggle}
        aria-expanded={expanded}
        aria-controls="service-guide-body"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Read less" : "Read more"}
        {expanded ? (
          <ChevronUp size={18} aria-hidden />
        ) : (
          <ChevronDown size={18} aria-hidden />
        )}
      </button>
      <div id="service-guide-body" hidden={!expanded}>
        <p>
          To support eligible service-based businesses, the Government of India
          provides Udyam Registration, an official MSME recognition system
          administered by the Ministry of Micro, Small and Medium Enterprises.
        </p>
        <p>
          Udyam Registration helps eligible service enterprises establish their
          identity as Micro, Small or Medium Enterprises (MSMEs) and access
          applicable government schemes, financial support programmes and
          business development opportunities.
        </p>
        <p>
          In this article, we will explain how Udyam Registration works for
          service businesses, who can apply, what information is required and
          how businesses can benefit from MSME recognition.
        </p>
        <div className={styles.topics}>
          <details open={expanded}>
            <summary>
              1. What Is Udyam Registration for Service Businesses?
            </summary>
            <div>
              <p>
                Udyam Registration is an online government registration facility
                through which eligible service-based enterprises can obtain
                official MSME recognition.
              </p>
              <p>
                Unlike traditional business registration systems, Udyam is based
                on self-declaration and verification through government
                databases.
              </p>
              <p>
                Examples of eligible service businesses include the following.
              </p>
              <ul>
                <li>Business and management consultancy firms</li>
                <li>Digital marketing and advertising agencies</li>
                <li>IT and software service providers</li>
                <li>Website development companies</li>
                <li>Accounting and business support services</li>
                <li>Recruitment and HR consultancy firms</li>
                <li>Repair and maintenance service providers</li>
                <li>Other eligible professional service businesses</li>
              </ul>
              <p>
                Once successfully registered, the enterprise receives a
                permanent Udyam Registration Number and an electronic Udyam
                Certificate.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>
              2. How Does Udyam Registration Work for Consultancy Businesses?
            </summary>
            <div>
              <p>
                The Udyam Registration process is completely online and
                paperless. A consultancy business can apply by providing the
                required business and identification details.
              </p>
              <ol>
                <li>
                  <strong>Aadhaar Verification</strong>
                  <p>
                    The applicant provides Aadhaar details for identity
                    verification. The Aadhaar holder depends on the business
                    structure.
                  </p>
                </li>
                <li>
                  <strong>PAN Verification</strong>
                  <p>
                    The applicant provides the applicable PAN details. The
                    enterprise information is verified through government
                    databases.
                  </p>
                </li>
                <li>
                  <strong>Business Information</strong>
                  <p>
                    The applicant enters the enterprise name, organisation type,
                    business address, bank details and other relevant
                    information.
                  </p>
                </li>
                <li>
                  <strong>Select Business Activity</strong>
                  <p>
                    The applicant selects the Services category and chooses the
                    appropriate National Industrial Classification (NIC) code
                    according to the actual consultancy activity.
                  </p>
                </li>
                <li>
                  <strong>Financial Information</strong>
                  <p>
                    Relevant investment, annual turnover and employee
                    information is provided or verified through available
                    government records.
                  </p>
                </li>
                <li>
                  <strong>Final Submission</strong>
                  <p>
                    Review the information and complete the required
                    declarations before submitting the application.
                  </p>
                </li>
                <li>
                  <strong>Udyam Certificate</strong>
                  <p>
                    After successful registration, the enterprise receives its
                    Udyam Registration Number and digitally generated
                    certificate.
                  </p>
                </li>
              </ol>
            </div>
          </details>
          <details open={expanded}>
            <summary>3. Who Can Apply for Udyam Registration?</summary>
            <div>
              <p>
                Eligible service-based enterprises can apply for MSME
                recognition, subject to applicable government rules.
              </p>
              <ul>
                <li>Proprietorship consultancy firms</li>
                <li>Partnership firms</li>
                <li>Private Limited Companies</li>
                <li>Limited Liability Partnerships (LLPs)</li>
                <li>Other eligible business organisations</li>
                <li>Eligible individual service entrepreneurs</li>
              </ul>
              <p>
                A business should be genuinely engaged in an eligible economic
                activity and meet the applicable MSME classification criteria.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>
              4. Important Information Required for Registration
            </summary>
            <div>
              <p>Keep the following information ready before you start.</p>
              <ol>
                <li>Aadhaar details of the eligible applicant.</li>
                <li>
                  PAN details of the enterprise or proprietor, as applicable.
                </li>
                <li>GSTIN, wherever applicable.</li>
                <li>Name of the consultancy or service enterprise.</li>
                <li>Complete business address.</li>
                <li>Bank account details.</li>
                <li>Nature of consultancy or service activity.</li>
                <li>Appropriate NIC code.</li>
                <li>Investment and annual turnover information.</li>
                <li>Employee information.</li>
              </ol>
              <p>
                The official Udyam process does not generally require uploading
                supporting documents. Information is provided through
                self-declaration and relevant government database verification.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>
              5. Understanding NIC Codes for Consultancy Businesses
            </summary>
            <div>
              <p>
                NIC stands for National Industrial Classification. It is used to
                identify the actual economic activity performed by an
                enterprise.
              </p>
              <p>
                Selecting the correct NIC code is important because it describes
                the nature of the services provided by the business.
              </p>
              <table aria-label="Illustrative NIC codes for consultancy and service activities">
                <thead>
                  <tr>
                    <th scope="col">Consultancy or service activity</th>
                    <th scope="col">Illustrative NIC code</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Management consultancy</th>
                    <td>70200</td>
                  </tr>
                  <tr>
                    <th scope="row">
                      Computer consultancy and computer facilities management
                    </th>
                    <td>62020</td>
                  </tr>
                  <tr>
                    <th scope="row">Advertising activities</th>
                    <td>73100</td>
                  </tr>
                  <tr>
                    <th scope="row">
                      Other professional, scientific and technical activities
                      not elsewhere classified
                    </th>
                    <td>74909</td>
                  </tr>
                  <tr>
                    <th scope="row">
                      Other business support services not elsewhere classified
                    </th>
                    <td>82990</td>
                  </tr>
                </tbody>
              </table>
              <p>
                Choose the code that matches your actual services. Compare the
                full activity descriptions before making your selection.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>6. MSME Classification for Service Enterprises</summary>
            <div>
              <p>
                Service-based businesses are classified into Micro, Small and
                Medium categories using the combined investment and annual
                turnover criteria.
              </p>
              <table aria-label="MSME investment and annual turnover limits">
                <thead>
                  <tr>
                    <th scope="col">Category</th>
                    <th scope="col">Investment</th>
                    <th scope="col">Annual turnover</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Micro</th>
                    <td>Up to ₹2.5 crore</td>
                    <td>Up to ₹10 crore</td>
                  </tr>
                  <tr>
                    <th scope="row">Small</th>
                    <td>Up to ₹25 crore</td>
                    <td>Up to ₹100 crore</td>
                  </tr>
                  <tr>
                    <th scope="row">Medium</th>
                    <td>Up to ₹125 crore</td>
                    <td>Up to ₹500 crore</td>
                  </tr>
                </tbody>
              </table>
              <p>
                The MSME limits shown here took effect on 1 April 2025. Your
                business must meet both the investment and turnover limits for
                its category.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>
              7. Benefits of Udyam Registration for Consultancy Firms
            </summary>
            <div>
              <p>
                Udyam Registration can help eligible consultancy businesses
                access various MSME-related opportunities.
              </p>
              <ol>
                <li>
                  <strong>Official MSME Recognition</strong>
                  <p>
                    Provides the consultancy enterprise with an official
                    identity under the MSME framework.
                  </p>
                </li>
                <li>
                  <strong>Business Loan Opportunities</strong>
                  <p>
                    MSME recognition may help eligible businesses access
                    applicable bank lending and credit-guarantee schemes.
                  </p>
                </li>
                <li>
                  <strong>Government Tender Opportunities</strong>
                  <p>
                    Eligible service enterprises can explore government
                    procurement opportunities and applicable MSME procurement
                    benefits.
                  </p>
                </li>
                <li>
                  <strong>Delayed Payment Protection</strong>
                  <p>
                    Eligible micro and small service enterprises may receive
                    protection under applicable MSME delayed-payment provisions.
                  </p>
                </li>
                <li>
                  <strong>Government Schemes</strong>
                  <p>
                    Registered enterprises can explore applicable government
                    programmes for business development, technology improvement
                    and entrepreneurship support.
                  </p>
                </li>
                <li>
                  <strong>Business Credibility</strong>
                  <p>
                    An official MSME identity can help establish business
                    credentials when dealing with customers, vendors and other
                    organisations.
                  </p>
                </li>
              </ol>
              <p>
                Benefits are subject to the eligibility conditions of the
                respective government schemes. Registration does not guarantee
                loans, subsidies or contracts.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>8. Is Udyam Registration Free?</summary>
            <div>
              <p>Yes. Udyam Registration is free.</p>
              <p>
                There is no government registration fee for obtaining an Udyam
                Certificate.
              </p>
              <p>
                However, businesses may voluntarily engage a private consultancy
                or professional service provider for assistance with application
                preparation, information entry and related support. Such
                professional service charges are separate from government fees.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>9. Does Udyam Registration Require Renewal?</summary>
            <div>
              <p>
                No. Udyam Registration is permanent and does not require annual
                renewal.
              </p>
              <p>
                However, enterprises should keep their information updated and
                comply with applicable information-update requirements to
                maintain accurate MSME records.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>
              10. Why Should Consultancy Businesses Consider Udyam Registration?
            </summary>
            <div>
              <p>
                For a growing consultancy business, official MSME recognition
                can be an important step towards participating in the formal
                business ecosystem.
              </p>
              <p>
                It can help eligible enterprises explore financing
                opportunities, government schemes, procurement benefits and
                other support available to MSMEs.
              </p>
              <p>
                Whether you operate a management consultancy, IT consultancy,
                digital agency or business support firm, understanding Udyam
                Registration can help you make informed decisions about your
                business.
              </p>
            </div>
          </details>
        </div>
        <h4>Frequently Asked Questions for Service Businesses</h4>
        <div className={styles.topics}>
          <details open={expanded}>
            <summary>
              Q1. Can a consultancy business apply for Udyam Registration?
            </summary>
            <div>
              <p>
                Yes. Eligible consultancy businesses engaged in permitted
                service activities can apply for Udyam Registration.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>
              Q2. Can a small consultancy firm register as a Micro Enterprise?
            </summary>
            <div>
              <p>
                Yes. If the enterprise satisfies the prescribed investment and
                turnover limits, it can be classified as a Micro Enterprise.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>Q3. Is GST mandatory for Udyam Registration?</summary>
            <div>
              <p>
                GSTIN is required wherever applicable under the relevant GST
                provisions and MSME registration requirements.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>Q4. Can a consultancy firm add multiple services?</summary>
            <div>
              <p>
                Yes. Multiple eligible service activities can be included under
                one Udyam Registration.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>Q5. Is a physical office compulsory?</summary>
            <div>
              <p>
                A business must provide its valid enterprise address and other
                required details. The applicable registration requirements
                depend on the nature and structure of the enterprise.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>Q6. Can an existing consultancy firm apply?</summary>
            <div>
              <p>
                Yes. An existing eligible service enterprise can apply for Udyam
                Registration.
              </p>
            </div>
          </details>
          <details open={expanded}>
            <summary>Q7. How long is the Udyam Certificate valid?</summary>
            <div>
              <p>The registration is permanent and does not require renewal.</p>
            </div>
          </details>
        </div>
        <h4>Conclusion</h4>
        <p>
          Udyam Registration provides eligible consultancy firms and
          service-based enterprises with an opportunity to obtain official MSME
          recognition.
        </p>
        <p>
          With a simple online registration process, businesses can establish
          their MSME identity and explore applicable government-supported
          opportunities.
        </p>
        <p>
          For consultancy firms looking to grow, improve their business presence
          and participate in the MSME ecosystem, Udyam Registration can be a
          valuable step.
        </p>
        <aside className={styles.assistance}>
          <h4>Need assistance with Udyam Registration?</h4>
          <p>
            Ask for help understanding the information needed for a new
            registration, certificate update or correction.
          </p>
          <p>
            Udyam Registration is free. Udyamseva offers optional private
            assistance and is independent of the government.
          </p>
          <a className="btn" href="/contact">
            Ask for assistance
          </a>
        </aside>
        <button
          type="button"
          className={styles.toggle}
          aria-controls="service-guide-body"
          aria-expanded={expanded}
          onClick={() => {
            setExpanded(false);
            toggle.current?.focus({ preventScroll: true });
            toggle.current?.scrollIntoView({ block: "center" });
          }}
        >
          Read less <ChevronUp size={18} aria-hidden />
        </button>
      </div>
    </article>
  );
}
