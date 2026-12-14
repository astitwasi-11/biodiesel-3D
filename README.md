# BIODIESEL PRODUCTION PLANT – 3D PLOT PLAN
### Interactive 3D Industrial Plant Layout & Engineering Visualization System

<p align="center">

**BD-PL-LAY-0001 | Revision A**

**Chemical Engineering · Process Engineering · 3D Plant Design · Industrial Visualization**

</p>

---

## 1. Project Overview

The **Biodiesel Production Plant – 3D Plot Plan (BD-PL-LAY-0001)** is a browser-based engineering visualization project developed to represent the physical arrangement of a biodiesel manufacturing facility through an interactive three-dimensional plant environment.

The project focuses on translating a chemical manufacturing process into a spatially organized industrial plant model, integrating process equipment, storage systems, material handling sections, utilities, and associated plant infrastructure.

The system aims to provide an engineering-oriented visualization environment where users can explore the physical arrangement of equipment, understand process connectivity, examine plant sections, and communicate industrial plant design concepts through an interactive 3D interface.

Rather than presenting the manufacturing process exclusively through conventional two-dimensional diagrams, the application introduces a spatial representation of the production facility.

### Core Engineering Concept

**Experimental Process → Process Engineering → Equipment Identification → Plant Layout → 3D Visualization**

The platform is designed as a conceptual engineering visualization system and should not be interpreted as a certified construction-ready plant design.

---

## 2. Project Objectives

The primary objectives are:

- Develop an interactive three-dimensional representation of a biodiesel manufacturing facility.
- Translate the biodiesel manufacturing sequence into an organized industrial equipment layout.
- Represent major process equipment and associated infrastructure.
- Establish equipment identification and tagging conventions.
- Improve understanding of industrial plant arrangement and process relationships.
- Demonstrate the application of digital visualization in chemical engineering.
- Provide a foundation for future integration with PFDs, P&IDs, equipment specifications, and engineering databases.

### Engineering Domains

| Domain | Application |
|---|---|
| Chemical Engineering | Biodiesel manufacturing process |
| Process Engineering | Process sequence and equipment relationships |
| Plant Engineering | Equipment positioning and plot planning |
| Mechanical Engineering | Conceptual equipment representation |
| Digital Engineering | Interactive 3D visualization |
| Software Engineering | Browser-based application architecture |

---

## 3. Biodiesel Manufacturing Process

The conceptual manufacturing process is based on the transesterification of waste cooking oil.

### Experimental Reference Basis

| Parameter | Experimental quantity |
|---|---:|
| Waste cooking oil | 350 mL |
| Methanol | 70 mL |
| Sodium hydroxide | 3.5 g |
| Approximate biodiesel obtained | 300 mL |

These values represent the laboratory experimental basis associated with the project. They are not industrial design flow rates or plant production capacities.

### Chemical Reaction

The overall transesterification reaction can be represented as:

**Triglyceride + 3 Methanol ⇌ 3 Fatty Acid Methyl Esters + Glycerol**

Where:

- Triglyceride: Waste cooking oil-derived feedstock.
- Methanol: Alcohol reactant.
- Fatty Acid Methyl Esters (FAME): Biodiesel.
- Glycerol: Main reaction by-product.
- Sodium hydroxide: Homogeneous alkaline catalyst.

---

## 4. Process Flow Diagram (PFD)

The following diagram represents the conceptual manufacturing sequence.

```mermaid
flowchart TD
    A["Waste Cooking Oil Storage"] --> B["Feed Preparation"]
    B --> C["Oil Pretreatment"]
    C --> D["Methanol Storage"]
    D --> E["Methanol + NaOH Preparation"]
    E --> F["Transesterification Reactor"]
    C --> F
    F --> G["Phase Separation"]
    G --> H["Crude Biodiesel"]
    G --> I["Crude Glycerol"]
    H --> J["Biodiesel Washing"]
    J --> K["Drying and Purification"]
    K --> L["Final Biodiesel Storage"]
    I --> M["Glycerol Recovery"]
```

### Main Process Sections

**Section 100 – Feedstock Handling**

Reception, storage and preliminary preparation of waste cooking oil.

**Section 200 – Reagent Preparation**

Methanol storage and preparation of the catalyst solution.

**Section 300 – Reaction Section**

Transesterification reaction under controlled process conditions.

**Section 400 – Separation Section**

Separation of biodiesel-rich and glycerol-rich phases.

**Section 500 – Biodiesel Purification**

Washing, drying and removal of residual impurities.

**Section 600 – Product Storage**

Storage and handling of the final biodiesel product.

**Section 700 – By-product Handling**

Collection and potential recovery of the glycerol-rich stream.

---

## 5. Plant Equipment Identification

The following is a proposed equipment-tagging framework. Final equipment tags must be reconciled with the actual 3D model and engineering drawings.

| Equipment Tag | Equipment Description | Process Section |
|---|---|---|
| TK-101 | Waste cooking oil storage tank | Feedstock |
| P-101 | Feed transfer pump | Feedstock |
| FL-101 | Feed filtration unit | Pretreatment |
| TK-201 | Methanol storage tank | Reagent |
| TK-202 | Catalyst preparation tank | Reagent |
| P-201 | Reagent transfer pump | Reagent |
| R-301 | Transesterification reactor | Reaction |
| HX-301 | Process heating exchanger | Reaction |
| V-401 | Phase separation vessel | Separation |
| TK-501 | Biodiesel washing vessel | Purification |
| DR-501 | Biodiesel drying unit | Purification |
| TK-601 | Finished biodiesel storage tank | Product |
| TK-701 | Glycerol collection tank | By-product |

**Note:** These are proposed identifiers, not a verified equipment register from the deployed model.

---

## 6. Plant Layout Architecture

The conceptual plant arrangement follows the manufacturing sequence to support logical material movement and process organization.

```mermaid
flowchart TB
    subgraph AREA1["AREA 100 – FEEDSTOCK"]
        A["Oil Storage"]
        B["Transfer Pump"]
        C["Filtration"]
        A --> B --> C
    end

    subgraph AREA2["AREA 200 – REAGENTS"]
        D["Methanol Storage"]
        E["Catalyst Preparation"]
        F["Reagent Transfer"]
        D --> E --> F
    end

    subgraph AREA3["AREA 300 – REACTION"]
        G["Transesterification Reactor"]
        H["Heating System"]
        G --- H
    end

    subgraph AREA4["AREA 400 – SEPARATION"]
        I["Phase Separator"]
    end

    subgraph AREA5["AREA 500 – PURIFICATION"]
        J["Washing"]
        K["Drying"]
        J --> K
    end

    subgraph AREA6["AREA 600 – STORAGE"]
        L["Biodiesel Storage"]
        M["Glycerol Storage"]
    end

    C --> G
    F --> G
    G --> I
    I --> J
    I --> M
    K --> L
```

The physical layout must additionally account for safe access, maintenance clearances, drainage, hazardous-area classification, emergency access, and applicable process safety requirements.

---

## 7. System Architecture

The application can be understood through the following logical architecture.

```mermaid
flowchart TB
    USER["User / Engineer"]

    subgraph PRESENTATION["PRESENTATION LAYER"]
        UI["Web Application Interface"]
        VIEW["3D Plant View"]
        PANEL["Equipment Information"]
        CONTROL["Navigation Controls"]
    end

    subgraph APPLICATION["APPLICATION LAYER"]
        STATE["Application State"]
        SCENE["Scene Management"]
        SELECT["Equipment Selection"]
        CAMERA["Camera Management"]
    end

    subgraph ENGINE["3D VISUALIZATION LAYER"]
        RENDER["3D Rendering Engine"]
        GEO["Equipment Geometry"]
        MAT["Materials and Lighting"]
        PIPE["Piping and Connections"]
    end

    subgraph DATA["DATA LAYER"]
        EQUIP["Equipment Data"]
        LAYOUT["Layout Coordinates"]
        CONFIG["Configuration"]
    end

    USER --> UI
    UI --> VIEW
    UI --> PANEL
    UI --> CONTROL
    VIEW --> STATE
    PANEL --> SELECT
    CONTROL --> CAMERA
    STATE --> SCENE
    SELECT --> EQUIP
    CAMERA --> RENDER
    SCENE --> RENDER
    EQUIP --> GEO
    LAYOUT --> GEO
    CONFIG --> MAT
    GEO --> RENDER
    PIPE --> RENDER
```

This is a logical architecture diagram. The actual implementation should be documented against the source-code modules.

---

## 8. 3D Visualization Architecture

The 3D environment is conceptually divided into multiple functional components.

```mermaid
flowchart TD
    A["3D Application Initialization"]
    B["Scene Creation"]
    C["Camera Configuration"]
    D["Lighting Configuration"]
    E["Equipment Geometry"]
    F["Material Assignment"]
    G["Equipment Positioning"]
    H["Piping and Connections"]
    I["Interactive Controls"]
    J["Rendering"]
    K["User Interaction"]

    A --> B
    B --> C
    B --> D
    B --> E
    E --> F
    F --> G
    G --> H
    H --> I
    C --> J
    D --> J
    I --> J
    J --> K
    K --> I
```

### Visualization Components

- **Scene Management:** Organizes the virtual industrial environment.
- **Camera System:** Provides perspective and viewing controls.
- **Equipment Geometry:** Represents tanks, reactors, vessels and other equipment.
- **Materials:** Defines the visual appearance of equipment and structures.
- **Lighting:** Improves depth perception and object visibility.
- **Piping Representation:** Illustrates conceptual process connections.
- **Interaction System:** Enables navigation and equipment exploration.

---

## 9. Technology Stack

The precise framework and library versions must be confirmed from the project source repository.

The intended technology categories are:

| Layer | Technology |
|---|---|
| Application Hosting | Vercel |
| User Interface | Project frontend framework |
| 3D Visualization | Project's WebGL/3D rendering library |
| Programming | Project source language |
| Package Management | Node.js package manager, if applicable |
| Version Control | Git and GitHub |
| Deployment | Vercel CI/CD |

Do not assume that a library is installed merely because the application displays 3D graphics. Verify the dependencies in the package manifest.

---

## 10. Installation and Local Setup

### Prerequisites

Install the following tools where applicable:

1. Git – for source-code version control.
2. Node.js – if the frontend uses a Node-based framework.
3. npm – normally included with Node.js.
4. Visual Studio Code – recommended source-code editor.
5. A modern browser – Chrome, Edge or Firefox.

### Step 1 – Clone the Repository

Replace the repository URL with the actual GitHub repository URL.

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
```

### Step 2 – Open the Project

```bash
cd YOUR_REPOSITORY
```

Open the directory in Visual Studio Code:

```bash
code .
```

### Step 3 – Inspect the Project

Check the root directory for:

- `package.json`
- `package-lock.json`
- `vite.config.*`
- `next.config.*`
- `src/`
- `public/`
- `index.html`

The actual files determine the framework and installation procedure.

### Step 4 – Install Dependencies

For an npm-based frontend:

```bash
npm install
```

This installs the dependencies specified in `package.json`.

### Step 5 – Start the Development Server

Check the available scripts:

```bash
npm run
```

If the project defines a `dev` script:

```bash
npm run dev
```

Open the local URL displayed in the terminal.

For example:

```text
http://localhost:5173
```

The port depends on the framework and configuration.

### Step 6 – Production Build

If the project provides a build script:

```bash
npm run build
```

Run the production preview if supported:

```bash
npm run preview
```

---

## 11. Environment Configuration

If the application requires environment variables, create a local environment file using the naming convention expected by the framework.

Example:

```env
# Example configuration only
VITE_APP_NAME=Biodiesel Plant 3D
VITE_APP_VERSION=1.0.0
```

Never commit API keys, passwords, private tokens or other secrets.

If the application does not use environment variables, this step can be skipped.

---

## 12. Deployment Using Vercel

The project is deployed at:

https://biodiesel-3-d.vercel.app/

### Deployment Workflow

```mermaid
flowchart TD
    A["Local Source Code"]
    B["Git Repository"]
    C["Push to GitHub"]
    D["Vercel Integration"]
    E["Dependency Installation"]
    F["Production Build"]
    G["Deployment"]
    H["Live Application"]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
```

### Deployment Procedure

1. Push the source code to GitHub.
2. Sign in to Vercel.
3. Select Add New Project.
4. Import the relevant GitHub repository.
5. Allow Vercel to detect the framework.
6. Verify the build command and output directory.
7. Configure required environment variables.
8. Deploy the application.
9. Open the generated deployment URL.
10. Test the 3D rendering and navigation functionality.

### Updating the Application

After making changes:

```bash
git add .
git commit -m "Update 3D biodiesel plant"
git push origin main
```

If the GitHub repository is connected to Vercel, a new deployment can be triggered automatically.

---

## 13. Engineering Design Considerations

A realistic industrial plant model requires more than visually attractive equipment.

The following engineering aspects should be considered during further development:

| Engineering Parameter | Design Consideration |
|---|---|
| Equipment spacing | Maintenance and operating access |
| Process routing | Logical material movement |
| Tank placement | Storage and transfer requirements |
| Reactor arrangement | Reaction and thermal management |
| Piping layout | Routing, isolation and drainage |
| Safety | Emergency access and hazardous areas |
| Utilities | Electrical, water, heating and other services |
| Maintenance | Equipment removal and servicing |
| Structural layout | Foundations and support requirements |

Actual design values must be established through engineering calculations and applicable codes rather than visual estimation.

---

## 14. Future Development Roadmap

The project can be expanded into a more comprehensive digital plant engineering environment.

### Phase I – 3D Visualization

- Improved equipment geometry.
- Equipment selection and identification.
- Interactive camera controls.
- Equipment visibility management.
- Process-section highlighting.

### Phase II – Engineering Integration

- PFD integration.
- P&ID representation.
- Equipment datasheets.
- Equipment register.
- Piping identification.
- Instrument tagging.

### Phase III – Process Intelligence

- Process flow visualization.
- Temperature and pressure indicators.
- Stream information panels.
- Equipment operating conditions.
- Process-state visualization.

### Phase IV – Advanced Plant Engineering

- Editable equipment coordinates.
- Dimension and elevation management.
- Plot-plan measurement tools.
- Exportable engineering drawings.
- Equipment schedule generation.
- Clash detection.

### Phase V – Digital Plant Environment

- Process simulation integration.
- DWSIM connectivity.
- Engineering data synchronization.
- Operating scenario visualization.
- Digital twin development.

These are proposed extensions, not claims about currently implemented features.

---

## 15. Current Project Limitations

The current application should be treated as an engineering visualization prototype unless independently validated.

The following limitations must be considered:

- A 3D model does not automatically establish process feasibility.
- Visual piping does not establish hydraulic adequacy.
- Equipment dimensions must be verified against engineering calculations.
- Plant safety distances require independent assessment.
- Pressure vessels require appropriate mechanical design.
- Hazardous-area classifications require formal assessment.
- Process conditions must be supported by material and energy balances.
- The laboratory biodiesel yield must not be used as an industrial production guarantee.

---

## 16. References and Engineering Standards

The following standards and technical resources are relevant to further development. Their applicability depends on the specific equipment, jurisdiction and design scope.

| Standard / Resource | Engineering Application |
|---|---|
| ISA-5.1 | Instrumentation symbols and identification |
| ISO 10628 | Diagrams for chemical and petrochemical industries |
| ISO 14617 | Graphical symbols for diagrams |
| ASME B31.3 | Process piping |
| API 650 | Welded storage tanks, where applicable |
| NFPA 30 | Flammable and combustible liquids |
| ASTM D6751 | Biodiesel fuel specification |
| EN 14214 | Fatty acid methyl ester fuel requirements |
| BIS IS 15607 | Biodiesel specification in India |

The use of a standard as a reference does not establish compliance or certification.

---

## 17. Repository Structure

The following is an illustrative structure. Adapt it to match the actual source repository.

```text
biodiesel-plant-3d/
│
├── public/
│   ├── models/
│   ├── textures/
│   └── assets/
│
├── src/
│   ├── components/
│   │   ├── PlantViewer
│   │   ├── EquipmentPanel
│   │   └── NavigationControls
│   │
│   ├── scene/
│   │   ├── SceneManager
│   │   ├── CameraManager
│   │   ├── Lighting
│   │   └── Renderer
│   │
│   ├── equipment/
│   │   ├── Tanks
│   │   ├── Reactors
│   │   ├── Pumps
│   │   └── Vessels
│   │
│   ├── data/
│   │   └── equipmentData
│   │
│   ├── styles/
│   │
│   └── main
│
├── .gitignore
├── package.json
├── README.md
└── index.html
```

---

## 18. Project Information

**Project Name:** Biodiesel Production Plant – 3D Plot Plan

**Drawing Reference:** BD-PL-LAY-0001

**Revision:** A

**Discipline:** Chemical Engineering / Plant Engineering

**Project Category:** Interactive 3D Industrial Plant Visualization

**Feedstock:** Waste Cooking Oil

**Process:** Alkaline Transesterification

**Deployment:** Vercel

**Live Application:** https://biodiesel-3-d.vercel.app/

---

## 19. Disclaimer

This project is intended for educational, conceptual engineering, visualization and demonstration purposes.

It is not a substitute for a professionally engineered plant design package, approved PFD, P&ID, plot plan, equipment datasheets, process safety study, mechanical design calculations or statutory approval.

All industrial implementation requires independent engineering verification, applicable regulatory compliance and qualified professional review.

---

## 20. Conclusion

The Biodiesel Production Plant – 3D Plot Plan demonstrates the intersection of chemical process engineering and interactive digital visualization.

By representing the physical arrangement of biodiesel production equipment within a navigable 3D environment, the project provides a foundation for understanding how process concepts can be translated into industrial plant layouts.

The long-term vision is to extend this platform beyond visualization into a structured digital engineering environment connecting process documentation, equipment data, plant layout and simulation workflows.

**From Chemical Reaction to Industrial Plant Visualization.**

**From Process Understanding to Digital Engineering.**
